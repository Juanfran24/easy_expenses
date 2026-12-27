/* eslint-env node */
const { createHmac } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { applicationDefault } = require("firebase-admin/app");
const { logger } = require("firebase-functions");
const { HttpsError } = require("firebase-functions/v2/https");

const windowMs = 60 * 60 * 1000;
const maxPerAddress = 5;
// Mobile carriers share one address among many people, so this stays well above one person's use.
const maxPerConnection = 30;

const templates = {
  verify: {
    mode: "verifyEmail", subject: "Confirma tu correo en Platario", file: "confirmar-correo.html",
    text: (greeting, link) => `${greeting} Creaste una cuenta en Platario con esta dirección. Confírmala para poder iniciar sesión:\n\n${link}\n\n¿No creaste esta cuenta? Ignora este mensaje y no se activará.`,
  },
  reset: {
    mode: "resetPassword", subject: "Crea una contraseña nueva para Platario", file: "contrasena-nueva.html",
    text: (greeting, link) => `${greeting} Recibimos una solicitud para cambiar la contraseña de tu cuenta. El enlace sirve una sola vez:\n\n${link}\n\n¿No la pediste? Ignora este mensaje. Tu contraseña actual sigue funcionando.`,
  },
};

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value) => value.replace(/[&<>"']/g, (char) => entities[char]);

function buildEmail(kind, user, firebaseLink, { from, site }) {
  const { mode, subject, file, text } = templates[kind];
  const code = new URL(firebaseLink).searchParams.get("oobCode");
  if (!code) throw new Error("Firebase no devolvió el código del enlace.");
  const link = `${site}/cuenta?${new URLSearchParams({ mode, oobCode: code, lang: "es" })}`;
  // Anyone can register someone else's address, so an unconfirmed name could carry their message.
  const name = user.emailVerified ? user.displayName?.trim().slice(0, 60) : "";
  const greeting = name ? `Hola, ${name}.` : "Hola.";
  const html = readFileSync(join(__dirname, "emails", file), "utf8")
    .replaceAll("Hola, %DISPLAY_NAME%.", () => escapeHtml(greeting))
    .replaceAll("%LINK%", () => escapeHtml(link))
    .replaceAll("__SITIO__", () => site);
  return { from, to: user.email, subject, html, text: text(greeting, link) };
}

async function sendWithResend(message, apiKey, request = fetch) {
  const response = await request("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    const { name } = await response.json().catch(() => ({}));
    throw new Error(`Resend respondió ${response.status} ${name ?? ""}`.trim());
  }
}

// Firebase's own message. Sent from here so the app gets the same answer whether or not the account exists.
async function sendResetWithFirebase(email, project = process.env.GCLOUD_PROJECT, request = fetch) {
  const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const token = emulator ? "owner" : (await applicationDefault().getAccessToken()).access_token;
  const origin = emulator ? `http://${emulator}/identitytoolkit.googleapis.com` : "https://identitytoolkit.googleapis.com";
  const response = await request(`${origin}/v1/projects/${project}/accounts:sendOobCode`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "X-Firebase-Locale": "es" },
    body: JSON.stringify({ requestType: "PASSWORD_RESET", email }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Firebase respondió ${response.status}`);
}

// Google appends the real address last; everything before it comes from the client.
function clientIp({ headers, ip }) {
  return String(headers["x-forwarded-for"] ?? "").split(",").at(-1).trim() || ip || "desconocida";
}

async function assertWithinLimits(db, limits, now) {
  const refs = limits.map(({ id }) => db.doc(`accountEmailLimits/${id}`));
  await db.runTransaction(async (tx) => {
    const current = (await tx.getAll(...refs)).map((snapshot) => {
      const startedAt = snapshot.get("startedAt") ?? 0;
      return now - startedAt < windowMs ? { startedAt, count: snapshot.get("count") } : { startedAt: now, count: 0 };
    });
    if (current.some(({ count }, index) => count >= limits[index].max)) {
      throw new HttpsError("resource-exhausted", "Pediste varios correos seguidos. Espera una hora e inténtalo de nuevo.");
    }
    current.forEach(({ startedAt, count }, index) => tx.set(refs[index], {
      startedAt, count: count + 1, expiresAt: new Date(startedAt + windowMs),
    }));
  });
}

function readRequest(data, auth) {
  const keys = Object.keys(data ?? {}).length;
  if (data?.kind === "verify" && keys === 2 && typeof data.expectedUid === "string") {
    if (!auth?.uid) throw new HttpsError("unauthenticated", "Inicia sesión para confirmar tu correo.");
    if (data.expectedUid !== auth.uid) throw new HttpsError("permission-denied", "Cambió la cuenta durante el envío.");
    return { kind: "verify", uid: auth.uid };
  }
  if (data?.kind === "reset" && keys === 2 && typeof data.email === "string") {
    const email = data.email.trim().toLowerCase();
    if (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { kind: "reset", email };
  }
  throw new HttpsError("invalid-argument", "Escribe un correo electrónico válido.");
}

async function sendReset(auth, email, options) {
  try {
    const user = await auth.getUserByEmail(email);
    if (user.disabled) return;
    try {
      await options.send(buildEmail("reset", user, await auth.generatePasswordResetLink(email), options));
    } catch (error) {
      logger.warn("Correo de contraseña enviado por Firebase", { reason: error.message });
      await options.sendWithFirebase(email);
    }
  } catch (error) {
    // Reporting it would reveal that the account exists.
    if (error.code !== "auth/user-not-found") logger.error("No se envió el correo de contraseña", { reason: error.message });
  }
}

async function sendVerification(auth, uid, options) {
  try {
    const user = await auth.getUser(uid);
    if (user.emailVerified || !user.email) return;
    await options.send(buildEmail("verify", user, await auth.generateEmailVerificationLink(user.email), options));
  } catch (error) {
    logger.warn("No se envió el correo de confirmación", { reason: error.message });
    throw new HttpsError("unavailable", "No pudimos enviar el correo.");
  }
}

async function sendAccountEmail(db, auth, { data, auth: session, rawRequest }, settings) {
  const options = {
    now: Date.now, minimumMs: 2_000, sendWithFirebase: sendResetWithFirebase,
    send: (message) => sendWithResend(message, settings.apiKey), ...settings,
  };
  const { apiKey, from, site, now, minimumMs } = options;
  // Without a sender the app uses Firebase's own email.
  if (!apiKey || !from || !site) throw new HttpsError("failed-precondition", "El envío de correos no está configurado.");
  const input = readRequest(data, session);
  const id = (value) => createHmac("sha256", apiKey).update(value).digest("hex");

  if (input.kind === "verify") {
    await assertWithinLimits(db, [{ id: id(`verify:${input.uid}`), max: maxPerAddress }], now());
    await sendVerification(auth, input.uid, options);
  } else {
    await assertWithinLimits(db, [
      { id: id(`reset:${input.email}`), max: maxPerAddress },
      { id: id(`ip:${clientIp(rawRequest)}`), max: maxPerConnection },
    ], now());
    // An unknown address does less work; the wait hides that difference.
    await Promise.all([
      sendReset(auth, input.email, options),
      new Promise((resolve) => setTimeout(resolve, minimumMs)),
    ]);
  }
  return { accepted: true };
}

module.exports = { clientIp, sendAccountEmail, sendResetWithFirebase, sendWithResend };
