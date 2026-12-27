const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { clientIp, sendAccountEmail } = require("./accountEmail");

// Runs without emulators or network: every message is captured, none is sent.
const site = "https://cuenta.example.test";
const from = "Platario <cuenta@example.test>";
const person = { uid: "u1", email: "ana@example.test", displayName: "Ana", emailVerified: true, disabled: false };
let docs, sent, firebaseSent, users, failure, now;

beforeEach(() => {
  docs = new Map();
  sent = [];
  firebaseSent = [];
  users = [person];
  failure = undefined;
  now = Date.parse("2026-12-23T12:00:00Z");
});

const db = {
  doc: (path) => ({ path }),
  runTransaction: (run) => run({
    getAll: async (...refs) => refs.map(({ path }) => ({ get: (field) => docs.get(path)?.[field] })),
    set: ({ path }, data) => docs.set(path, data),
  }),
};
const find = (field, value) => {
  const user = users.find((item) => item[field] === value);
  if (!user) throw Object.assign(new Error("no existe"), { code: "auth/user-not-found" });
  return user;
};
const link = (mode) => `https://demo.firebaseapp.com/__/auth/action?mode=${mode}&oobCode=co%2Bdigo&apiKey=clave&lang=en`;
const auth = {
  getUser: async (uid) => find("uid", uid),
  getUserByEmail: async (email) => find("email", email),
  generatePasswordResetLink: async () => link("resetPassword"),
  generateEmailVerificationLink: async () => link("verifyEmail"),
};
const call = (data, { uid, ip = "203.0.113.1", ...options } = {}) => sendAccountEmail(db, auth, {
  data, auth: uid ? { uid } : undefined, rawRequest: { headers: { "x-forwarded-for": ip } },
}, {
  apiKey: "re_prueba", from, site, minimumMs: 0, now: () => now,
  send: async (message) => { if (failure) throw failure; sent.push(message); },
  sendWithFirebase: async (email) => { firebaseSent.push(email); },
  ...options,
});
const reset = (email = person.email, options) => call({ kind: "reset", email }, options);

test("la contraseña nueva llega con el diseño propio y abre la página de cuenta", async () => {
  assert.deepEqual(await reset(" Ana@Example.test "), { accepted: true });
  assert.equal(sent.length, 1);
  const { to, subject, html, text } = sent[0];
  assert.deepEqual([to, sent[0].from, subject], [person.email, from, "Crea una contraseña nueva para Platario"]);
  assert.match(html, /Hola, Ana\./);
  assert.ok(html.includes(`href="${site}/cuenta?mode=resetPassword&amp;oobCode=co%2Bdigo&amp;lang=es"`));
  assert.ok(text.includes(`${site}/cuenta?mode=resetPassword&oobCode=co%2Bdigo&lang=es`));
  assert.doesNotMatch(html + text, /%LINK%|%DISPLAY_NAME%|__SITIO__|firebaseapp/);
});

test("responde lo mismo exista o no la cuenta", async () => {
  users.push({ ...person, uid: "u2", email: "baja@example.test", disabled: true });
  for (const email of ["nadie@example.test", "baja@example.test"]) assert.deepEqual(await reset(email), { accepted: true });
  assert.equal(sent.length, 0);
});

test("un nombre no confirmado o con HTML no entra tal cual en el correo", async () => {
  users = [{ ...person, displayName: "Entra a malo.example", emailVerified: false }];
  await reset();
  assert.doesNotMatch(sent[0].html, /malo\.example/);
  users = [{ ...person, displayName: "<b>$& Ana</b>" }];
  await reset();
  assert.ok(sent[1].html.includes("Hola, &lt;b&gt;$&amp; Ana&lt;/b&gt;."));
});

test("si Resend falla, la contraseña sale por Firebase con la misma respuesta", async () => {
  failure = new Error("daily_quota_exceeded");
  assert.deepEqual(await reset(), { accepted: true });
  assert.deepEqual(firebaseSent, [person.email]);
  const broken = { sendWithFirebase: async () => { throw new Error("caído"); } };
  assert.deepEqual(await reset(person.email, broken), { accepted: true });
});

test("la confirmación solo va al correo de la sesión y no incluye el nombre", async () => {
  users = [{ ...person, emailVerified: false }];
  assert.deepEqual(await call({ kind: "verify", expectedUid: "u1" }, { uid: "u1" }), { accepted: true });
  assert.deepEqual([sent[0].to, sent[0].subject], [person.email, "Confirma tu correo en Platario"]);
  assert.ok(sent[0].html.includes("mode=verifyEmail"));
  assert.doesNotMatch(sent[0].html, /Ana/);
  await assert.rejects(call({ kind: "verify", expectedUid: "u1" }), { code: "unauthenticated" });
  await assert.rejects(call({ kind: "verify", expectedUid: "u1" }, { uid: "u2" }), { code: "permission-denied" });
  users = [person];
  await call({ kind: "verify", expectedUid: "u1" }, { uid: "u1" });
  assert.equal(sent.length, 1);
});

test("si la confirmación falla, la app se entera para usar el correo de Firebase", async () => {
  users = [{ ...person, emailVerified: false }];
  failure = new Error("caído");
  await assert.rejects(call({ kind: "verify", expectedUid: "u1" }, { uid: "u1" }), { code: "unavailable" });
});

test("limita por dirección, exista o no, y vuelve a permitir después de una hora", async () => {
  for (const email of [person.email, "nadie@example.test"]) {
    for (let i = 0; i < 5; i++) await reset(email, { ip: `203.0.113.${i}` });
    await assert.rejects(reset(email.toUpperCase(), { ip: "203.0.113.99" }), { code: "resource-exhausted" });
  }
  assert.equal(sent.length, 5);
  now += 60 * 60 * 1000;
  await reset();
  assert.equal(sent.length, 6);
});

test("limita por conexión sin guardar direcciones legibles", async () => {
  for (let i = 0; i < 30; i++) await reset(`p${i}@example.test`);
  await assert.rejects(reset("otra@example.test"), { code: "resource-exhausted" });
  await reset("otra@example.test", { ip: "203.0.113.2" });
  assert.doesNotMatch(JSON.stringify([...docs]), /example\.test|203\.0\.113/);
  assert.ok([...docs.values()].every(({ expiresAt }) => expiresAt instanceof Date));
});

test("usa la última dirección de la cadena, que el cliente no puede inventar", () => {
  assert.equal(clientIp({ headers: { "x-forwarded-for": "1.1.1.1, 203.0.113.7" }, ip: "1.1.1.1" }), "203.0.113.7");
  assert.equal(clientIp({ headers: {}, ip: "203.0.113.8" }), "203.0.113.8");
});

test("rechaza datos inválidos y no hace nada sin configurar", async () => {
  for (const data of [undefined, {}, { kind: "otro" }, { kind: "reset" }, { kind: "reset", email: "ana" },
    { kind: "reset", email: ["ana@example.test"] }, { kind: "reset", email: `${"a".repeat(250)}@b.co` },
    { kind: "reset", email: person.email, extra: 1 }, { kind: "verify" }]) {
    await assert.rejects(call(data, { uid: "u1" }), { code: "invalid-argument" }, JSON.stringify(data));
  }
  for (const missing of [{ from: "" }, { site: "" }, { apiKey: "" }]) {
    await assert.rejects(reset(person.email, missing), { code: "failed-precondition" });
  }
  assert.equal(docs.size + sent.length, 0);
});
