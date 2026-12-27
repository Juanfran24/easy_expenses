import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { SourceTextModule, SyntheticModule } from "node:vm";
import { JSDOM } from "jsdom";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [html, source] = await Promise.all([read("./account-deletion/cuenta.html"), read("./account-deletion/cuenta.mjs")]);
const failure = (code) => Object.assign(new Error("Synthetic rejection"), { code });

async function page(t, search, { verify = async () => "laura@example.test", confirm = async () => {}, apply = async () => {}, phone = true, config = {} } = {}) {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: `http://127.0.0.1:4100/cuenta${search}` });
  const { window } = dom;
  t.after(() => window.close());
  const calls = [];
  Object.defineProperty(window.navigator, "userAgent", { value: phone ? "Android" : "Windows" });
  window.fetch = async () => ({ ok: true, json: async () => ({ firebase: {}, ...config }) });
  const imports = {
    "firebase-app.js": { initializeApp: () => ({}) },
    "firebase-auth.js": {
      initializeAuth: () => ({}), inMemoryPersistence: {}, connectAuthEmulator() {},
      verifyPasswordResetCode: async (_, code) => { calls.push(["verify", code]); return verify(); },
      confirmPasswordReset: async (_, code, value) => { calls.push(["confirm", code, value]); return confirm(); },
      applyActionCode: async (_, code) => { calls.push(["apply", code]); return apply(); },
    },
  };
  const context = dom.getInternalVMContext();
  const module = new SourceTextModule(source, { context });
  await module.link((specifier) => {
    const values = imports[specifier.split("/").at(-1)];
    return new SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    }, { context });
  });
  await module.evaluate();
  const settle = async () => { for (let i = 0; i < 5; i++) await setImmediate(); };
  await settle();
  const get = (id) => window.document.getElementById(id);
  return {
    calls, get, window,
    title: () => get("title").textContent,
    click: async () => { get("submit").click(); await settle(); },
  };
}

test("guarda la contraseña nueva y retira el código de la dirección", async (t) => {
  const ui = await page(t, "?mode=resetPassword&oobCode=abc");
  assert.equal(ui.title(), "Crea una contraseña nueva");
  assert.match(ui.get("text").textContent, /laura@example\.test/);
  ui.get("password").value = "corta";
  await ui.click();
  assert.match(ui.get("error").textContent, /al menos 6/);
  ui.get("password").value = "suficiente";
  await ui.click();
  assert.deepEqual(ui.calls, [["verify", "abc"], ["confirm", "abc", "suficiente"]]);
  assert.equal(ui.title(), "Contraseña guardada");
  assert.equal(ui.get("password-form").hidden, true);
  assert.equal(ui.get("password").value, "");
  assert.equal(ui.window.location.search, "");
  assert.equal(ui.get("open-app").hidden, false);
  assert.equal(ui.get("open-app").getAttribute("href"), "platario://");
});

test("abre la app del entorno configurado", async (t) => {
  const ui = await page(t, "?mode=verifyEmail&oobCode=abc", { config: { appScheme: "platarioalertsqa" } });
  await ui.click();
  assert.equal(ui.get("open-app").getAttribute("href"), "platarioalertsqa://");
});

test("confirma el correo solo después de tocar el botón", async (t) => {
  const ui = await page(t, "?mode=verifyEmail&oobCode=abc", { phone: false });
  assert.deepEqual(ui.calls, []);
  await ui.click();
  assert.deepEqual(ui.calls, [["apply", "abc"]]);
  assert.equal(ui.title(), "Correo confirmado");
  assert.equal(ui.get("open-app").hidden, true);
});

test("explica qué hacer con un enlace vencido, incompleto o desconocido", async (t) => {
  const expired = await page(t, "?mode=resetPassword&oobCode=abc", { verify: async () => { throw failure("auth/expired-action-code"); } });
  assert.equal(expired.title(), "Este enlace ya no sirve");
  assert.match(expired.get("text").textContent, /¿Olvidaste tu contraseña\?/);
  const used = await page(t, "?mode=verifyEmail&oobCode=abc", { apply: async () => { throw failure("auth/invalid-action-code"); } });
  await used.click();
  assert.match(used.get("text").textContent, /Inicia sesión en la app/);
  for (const search of ["", "?mode=verifyEmail", "?mode=toString&oobCode=abc"]) {
    const ui = await page(t, search);
    assert.equal(ui.title(), "Este enlace ya no sirve");
    assert.deepEqual(ui.calls, []);
  }
});

test("sin conexión conserva el enlace y permite reintentar", async (t) => {
  let online = false;
  const ui = await page(t, "?mode=resetPassword&oobCode=abc", {
    verify: async () => { if (!online) throw failure("auth/network-request-failed"); return "laura@example.test"; },
  });
  assert.equal(ui.title(), "No pudimos abrir el enlace");
  assert.match(ui.get("error").textContent, /internet/);
  online = true;
  await ui.click();
  assert.equal(ui.title(), "Crea una contraseña nueva");
});

test("restaura el correo anterior desde el aviso de cambio", async (t) => {
  const ui = await page(t, "?mode=recoverEmail&oobCode=abc");
  await ui.click();
  assert.equal(ui.title(), "Correo recuperado");
});

test("las plantillas llevan el enlace de Firebase y ningún script", async () => {
  for (const name of ["confirmar-correo", "contrasena-nueva"]) {
    const mail = await read(`../functions/emails/${name}.html`);
    assert.match(mail, /href="%LINK%"/);
    assert.doesNotMatch(mail, /<script|http:/);
  }
});
