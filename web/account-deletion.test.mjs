import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { SourceTextModule, SyntheticModule } from "node:vm";
import { JSDOM } from "jsdom";

const path = new URL("./account-deletion/", import.meta.url);
const [html, source] = await Promise.all([
  readFile(new URL("index.html", path), "utf8"),
  readFile(new URL("index.mjs", path), "utf8"),
]);
const receipt = "a".repeat(64);
const preview = { googlePreviewId: "synthetic-preview", receipt, confirmation: "b".repeat(64), personalCount: 1, legacyCount: 0, households: [] };
const rejected = (code) => Object.assign(new Error("Synthetic rejection"), { code: `functions/${code}` });

async function page(t, { googleClientId = "test.apps.googleusercontent.com", appCheckSiteKey, call, previousReceipt } = {}) {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://127.0.0.1:4100" });
  const { window } = dom;
  const auth = { currentUser: null };
  const requests = [];
  const appChecks = [];
  let widget;
  t.after(() => dom.window.close());
  if (previousReceipt) window.localStorage.setItem("easy-expenses.deletion-receipt", previousReceipt);
  window.google = { accounts: { id: {
    initialize(options) { widget = options; },
    renderButton(element) {
      const button = window.document.createElement("button");
      button.textContent = "Google";
      element.append(button);
    },
  } } };
  window.fetch = async () => ({ ok: true, json: async () => ({
    firebase: {}, privacyPolicyUrl: "./privacidad.html", supportEmail: "privacy@example.test", googleClientId, appCheckSiteKey,
  }) });
  const imports = {
    "firebase-app.js": { initializeApp: (_, name = "[DEFAULT]") => ({ name }) },
    "firebase-app-check.js": {
      initializeAppCheck: (app, options) => { appChecks.push({ app: app.name, options }); },
      ReCaptchaV3Provider: class { constructor(siteKey) { this.siteKey = siteKey; } },
    },
    "firebase-auth.js": {
      connectAuthEmulator() {}, EmailAuthProvider: { credential: () => ({}) }, initializeAuth: () => auth,
      inMemoryPersistence: {}, browserPopupRedirectResolver: {},
      GoogleAuthProvider: class {},
      signInWithPopup: async () => { assert.fail("Google no debe registrar una cuenta de Firebase"); },
      reauthenticateWithPopup: async () => { assert.fail("Google no debe abrir una sesión de Firebase"); },
      signInWithEmailAndPassword: async () => { auth.currentUser = { uid: "password-user", providerData: [{ providerId: "password" }], async getIdToken() {} }; },
      reauthenticateWithCredential: async () => {},
      signOut: async () => { auth.currentUser = null; },
    },
    "firebase-functions.js": {
      connectFunctionsEmulator() {}, getFunctions: () => ({}),
      httpsCallable: (_, name) => async (data) => {
        requests.push({ name, ...data });
        if (data.action === "beginPreview" || data.action === "beginConfirmation") return { data: { nonce: `${data.action}-nonce` } };
        return { data: await call(name, data) };
      },
    },
  };
  const context = dom.getInternalVMContext();
  const script = new SourceTextModule(source, { context });
  await script.link((specifier) => {
    const exports = imports[specifier.split("/").at(-1)];
    return new SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context });
  });
  await script.evaluate();
  await setImmediate();
  const get = (id) => window.document.getElementById(id);
  const submit = async (id) => {
    get(id).dispatchEvent(new window.Event("submit", { cancelable: true }));
    await setImmediate();
  };
  const chooseGoogle = async (credential) => {
    assert.ok(widget, "debe existir un botón de Google con desafío del servidor");
    widget.callback({ credential });
    await setImmediate();
  };
  const confirmEffects = async () => {
    get("confirm-effects").querySelector("input").checked = true;
    await submit("confirm-effects");
  };
  return { auth, appChecks, get, requests, submit, chooseGoogle, confirmEffects, storage: window.localStorage };
}

test("una segunda vista previa no borra el comprobante de una aceptación con estado incierto", async (t) => {
  const secondReceipt = "c".repeat(64);
  let first = true;
  const ui = await page(t, { call: async (_, data) => {
    if (data.action === "preview") return first ? preview : { ...preview, receipt: secondReceipt };
    if (data.action === "status") throw rejected(first ? "unavailable" : "not-found");
    throw rejected(first ? "unavailable" : "permission-denied");
  } });
  await ui.chooseGoogle("first-preview");
  await ui.confirmEffects();
  await ui.chooseGoogle("first-request");
  ui.get("sign-out").click();
  first = false;
  await setImmediate();
  await ui.chooseGoogle("second-preview");
  await ui.confirmEffects();
  await ui.chooseGoogle("second-request");
  assert.equal(ui.storage.getItem("easy-expenses.deletion-receipt"), receipt);
});

test("Google no inicia sesión en Firebase, verifica dos veces y recupera una respuesta perdida", async (t) => {
  const ui = await page(t, { call: async (name, data) => {
    if (name === "manageGoogleAccountDeletion" && data.action === "preview") return preview;
    if (name === "manageGoogleAccountDeletion" && data.action === "request") throw rejected("unavailable");
    assert.equal(name, "manageAccountDeletion");
    assert.deepEqual([data.action, data.receipt], ["status", receipt]);
    return { status: "pending" };
  } });
  await ui.chooseGoogle("first-proof");
  assert.equal(ui.get("preview").hidden, false);
  await ui.confirmEffects();
  await ui.chooseGoogle("second-proof");
  const [first, second] = ui.requests.filter(({ credential }) => credential);
  assert.deepEqual([first.nonce, first.credential], ["beginPreview-nonce", "first-proof"]);
  assert.deepEqual([second.nonce, second.credential, second.googlePreviewId, second.receipt],
    ["beginConfirmation-nonce", "second-proof", preview.googlePreviewId, receipt]);
  assert.match(ui.get("status").textContent, /recibida/);
  assert.equal(ui.auth.currentUser, null);

  const reloaded = await page(t, { previousReceipt: receipt, call: async (_, data) => {
    assert.equal(data.receipt, receipt);
    return { status: "completed" };
  } });
  assert.equal(reloaded.get("status-form").querySelector("input").value, receipt);
  await reloaded.submit("status-form");
  assert.match(reloaded.get("status").textContent, /Eliminamos la cuenta/);
});

test("Google desconocido o distinto no inicia un borrado ni deja el resumen de otra persona", async (t) => {
  const ui = await page(t, { call: async (_, data) => {
    if (data.action === "preview" && data.credential === "known") return preview;
    if (data.action === "status") throw rejected("not-found");
    throw rejected("permission-denied");
  } });
  await ui.chooseGoogle("unknown");
  assert.equal(ui.get("preview").hidden, true);
  assert.match(ui.get("message").textContent, /Google/);
  await ui.chooseGoogle("known");
  await ui.confirmEffects();
  ui.get("review-again").click(); // cancelar la confirmación no envía solicitud
  assert.equal(ui.get("preview").hidden, false);
  assert.equal(ui.requests.some(({ action }) => action === "request"), false);
  await ui.confirmEffects();
  await ui.chooseGoogle("wrong-account");
  assert.equal(ui.get("reauth").hidden, false);
  assert.match(ui.get("message").textContent, /misma cuenta/);
  assert.equal(ui.auth.currentUser, null);
});

test("si cambió el inventario, la web vuelve a pedir revisión antes de confirmar", async (t) => {
  const ui = await page(t, { call: async (_, data) => {
    if (data.action === "preview") return preview;
    if (data.action === "status") throw rejected("not-found");
    throw rejected("failed-precondition");
  } });
  await ui.chooseGoogle("first-proof");
  await ui.confirmEffects();
  await ui.chooseGoogle("second-proof");
  assert.equal(ui.get("reauth").hidden, true);
  assert.equal(ui.get("login").hidden, false);
  assert.match(ui.get("message").textContent, /vista previa/);
});

test("sin configuración de Google, correo y contraseña y el comprobante siguen disponibles", async (t) => {
  const ui = await page(t, { googleClientId: "", call: async (_, data) => {
    if (data.action === "preview") return preview;
    assert.equal(data.action, "request");
    return { status: "pending" };
  } });
  assert.equal(ui.get("google-login").hidden, true);
  await ui.submit("login-form");
  assert.equal(ui.get("preview").hidden, false);
  await ui.confirmEffects();
  await ui.submit("password-reauth");
  assert.match(ui.get("status").textContent, /recibida/);
  assert.equal(ui.requests.some(({ name }) => name === "manageGoogleAccountDeletion"), false);
});

test("App Check solo se activa con clave y sobre la app que llama al endpoint de Google", async (t) => {
  const without = await page(t, { call: async () => preview });
  assert.deepEqual(without.appChecks, []);

  const withKey = await page(t, { appCheckSiteKey: " site-key ", call: async () => preview });
  assert.equal(withKey.appChecks.length, 1);
  assert.equal(withKey.appChecks[0].app, "public-deletion-status");
  assert.equal(withKey.appChecks[0].options.provider.siteKey, "site-key");
  assert.equal(withKey.appChecks[0].options.isTokenAutoRefreshEnabled, true);
});
