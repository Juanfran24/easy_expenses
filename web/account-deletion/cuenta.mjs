// Opened by the account emails: Firebase sends every template to this page.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.7.3/firebase-app.js";
import {
  applyActionCode, confirmPasswordReset, connectAuthEmulator, initializeAuth, inMemoryPersistence, verifyPasswordResetCode,
} from "https://www.gstatic.com/firebasejs/11.7.3/firebase-auth.js";

const get = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const mode = query.get("mode");
const code = query.get("oobCode");
const password = get("password");
const submit = get("submit");
const onPhone = /Android|iPhone|iPad/i.test(navigator.userAgent);
const deadLink = ["auth/expired-action-code", "auth/invalid-action-code", "auth/user-disabled", "auth/user-not-found"];
const offline = "No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.";

// These wait for a tap: some mail programs open links on their own to scan them.
const confirmations = {
  verifyEmail: {
    title: "Confirma tu correo", text: "Un toque más y podrás iniciar sesión en Platario.", button: "Confirmar mi correo",
    done: "Correo confirmado", next: "Tu cuenta está lista. Vuelve a la app e inicia sesión.",
  },
  verifyAndChangeEmail: {
    title: "Confirma tu correo nuevo", text: "Desde ahora lo usarás para iniciar sesión en Platario.", button: "Confirmar correo nuevo",
    done: "Correo actualizado", next: "Vuelve a la app e inicia sesión con tu correo nuevo.",
  },
  recoverEmail: {
    title: "Recupera tu correo anterior", text: "Se cambió el correo de tu cuenta. Si no fuiste tú, vuelve a dejar el anterior.",
    button: "Recuperar correo anterior", done: "Correo recuperado",
    next: "Cambia también tu contraseña: en la app, toca «¿Olvidaste tu contraseña?».",
  },
};
let auth;
let run;

function show(title, text, button) {
  get("title").textContent = title;
  get("text").textContent = text;
  get("error").textContent = "";
  submit.hidden = !button;
  submit.textContent = button ?? "";
}

function finish(title, text, success) {
  run = undefined;
  // The code no longer serves; keep it out of the address bar and history.
  history.replaceState(null, "", location.pathname);
  show(title, text);
  get("password-form").hidden = true;
  password.value = "";
  get("done").toggleAttribute("hidden", !success);
  get("open-app").hidden = !onPhone;
  get("title").focus();
}

function linkFailed() {
  finish("Este enlace ya no sirve", mode === "resetPassword"
    ? "Venció o ya lo usaste. Abre la app y pide uno nuevo en «¿Olvidaste tu contraseña?»."
    : mode === "verifyEmail"
      ? "Venció o ya lo usaste. Inicia sesión en la app: si tu correo sigue sin confirmar, te enviaremos otro enlace."
      : "Venció, ya lo usaste o está incompleto. Vuelve a la app e inténtalo de nuevo.", false);
}

async function attempt(work) {
  if (submit.disabled) return;
  submit.disabled = true;
  get("error").textContent = "";
  try {
    await work();
  } catch (error) {
    if (deadLink.includes(error.code)) linkFailed();
    else if (error.code === "auth/weak-password" || error.code === "auth/password-does-not-meet-requirements") {
      get("error").textContent = "Elige una contraseña más segura.";
      password.focus();
    } else get("error").textContent = offline;
  } finally {
    submit.disabled = false;
  }
}

async function openPasswordForm() {
  get("email").value = await verifyPasswordResetCode(auth, code);
  show("Crea una contraseña nueva", `Para la cuenta ${get("email").value}`, "Guardar contraseña");
  get("password-form").hidden = false;
  run = async () => {
    if (password.value.length < 6) {
      get("error").textContent = "La contraseña debe tener al menos 6 caracteres.";
      password.focus();
      return;
    }
    await confirmPasswordReset(auth, code, password.value);
    finish("Contraseña guardada", "Vuelve a la app e inicia sesión con tu contraseña nueva.", true);
  };
}

async function start() {
  const response = await fetch("./config.json");
  if (!response.ok) throw new Error("config");
  const config = await response.json();
  get("open-app").href = `${config.appScheme ?? "platario"}://`;
  if (!code || (mode !== "resetPassword" && !Object.hasOwn(confirmations, mode ?? ""))) return linkFailed();
  auth ??= initializeAuth(initializeApp(config.firebase), { persistence: inMemoryPersistence });
  if (config.emulators) connectAuthEmulator(auth, `http://127.0.0.1:${config.emulators.authPort}`, { disableWarnings: true });
  if (mode === "resetPassword") return openPasswordForm();
  const step = confirmations[mode];
  show(step.title, step.text, step.button);
  run = async () => {
    await applyActionCode(auth, code);
    finish(step.done, step.next, true);
  };
}

submit.addEventListener("click", () => attempt(run));
get("password-form").addEventListener("submit", (event) => { event.preventDefault(); void attempt(run); });
get("reveal").addEventListener("click", () => {
  const visible = password.type === "password";
  password.type = visible ? "text" : "password";
  get("reveal").textContent = visible ? "Ocultar" : "Mostrar";
  get("reveal").setAttribute("aria-pressed", String(visible));
});

run = start;
void attempt(async () => {
  try {
    await start();
  } catch (error) {
    if (!deadLink.includes(error.code)) show("No pudimos abrir el enlace", "Tu enlace sigue siendo válido.", "Reintentar");
    throw error;
  }
});
