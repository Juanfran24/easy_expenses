/* eslint-env node */
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { deleteApp, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { sendAccountEmail, sendResetWithFirebase } = require("./accountEmail");

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const local = [process.env.FIRESTORE_EMULATOR_HOST, authHost].every((host) => /^127\.0\.0\.1:\d+$/.test(host ?? ""));

if (!local) {
  test("Los correos de cuenta requieren Auth y Firestore locales", { skip: true }, () => {});
} else {
  const projectId = process.env.GCLOUD_PROJECT ?? "demo-easy-expenses-household";
  const app = initializeApp({ projectId }, "account-email-test");
  const db = getFirestore(app);
  const auth = getAuth(app);
  const site = "https://cuenta.example.test";
  after(() => deleteApp(app));

  const identity = async (action, body) => {
    const response = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    assert.equal(response.status, 200, action);
    return response.json();
  };
  const person = async (properties) => auth.createUser({ email: `${randomUUID()}@example.test`, password: "anterior-1", ...properties });
  const call = async (data, uid) => {
    const sent = [];
    const ip = randomUUID();
    await sendAccountEmail(db, auth, { data, auth: uid && { uid }, rawRequest: { headers: { "x-forwarded-for": ip } } }, {
      apiKey: "re_prueba", from: "Platario <cuenta@example.test>", site, minimumMs: 0,
      send: async (message) => { sent.push(message); },
    });
    return sent;
  };
  const codeIn = ({ text }) => new URL(text.match(/https:\S+/)[0]).searchParams.get("oobCode");

  test("el enlace del correo cambia la contraseña de verdad", async () => {
    const { email } = await person();
    const [message] = await call({ kind: "reset", email });
    await identity("resetPassword", { oobCode: codeIn(message), newPassword: "nueva-12345" });
    await identity("signInWithPassword", { email, password: "nueva-12345", returnSecureToken: true });
  });

  test("el enlace del correo confirma la dirección", async () => {
    const { uid } = await person();
    const [message] = await call({ kind: "verify", expectedUid: uid }, uid);
    await identity("update", { oobCode: codeIn(message) });
    assert.equal((await auth.getUser(uid)).emailVerified, true);
  });

  test("una dirección sin cuenta no genera correo", async () => {
    assert.deepEqual(await call({ kind: "reset", email: `${randomUUID()}@example.test` }), []);
  });

  test("solicitudes simultáneas no superan el límite", async () => {
    const { email } = await person();
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => call({ kind: "reset", email })));
    assert.equal(results.filter(({ status }) => status === "fulfilled").length, 5);
    for (const { reason } of results.filter(({ status }) => status === "rejected")) assert.equal(reason.code, "resource-exhausted");
  });

  test("el respaldo pide el correo a Firebase", async () => {
    const { email } = await person();
    await sendResetWithFirebase(email, projectId);
    const codes = await (await fetch(`http://${authHost}/emulator/v1/projects/${projectId}/oobCodes`)).json();
    assert.ok(codes.oobCodes.some((item) => item.email === email && item.requestType === "PASSWORD_RESET"));
  });
}
