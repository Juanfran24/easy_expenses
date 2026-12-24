import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { URL } from "node:url";
import { JSDOM } from "jsdom";

const site = new URL("./account-deletion/", import.meta.url);
const read = (path) => readFile(new URL(path, site), "utf8");
const load = async (name) => new JSDOM(await read(name)).window.document;
const names = ["privacidad.html", "terminos.html"];
const pages = await Promise.all(names.map(async (name) => ({ name, document: await load(name) })));
const { supportEmail } = JSON.parse(await read("config.json"));
const hrefs = (document) => [...document.querySelectorAll("a[href]")].map((link) => link.getAttribute("href"));

for (const { name, document } of pages) {
  test(`${name}: los enlaces internos existen y llevan a las otras páginas`, async () => {
    const internal = hrefs(document).filter((href) => !/^(https|mailto):/.test(href));
    for (const href of internal) {
      const [path, id] = href.split("#");
      const target = path ? await load(path === "./" ? "index.html" : path) : document;
      if (id) assert.ok(target.getElementById(id), `no existe ${href}`);
    }
    for (const other of ["./", ...names.filter((page) => page !== name).map((page) => `./${page}`)]) {
      assert.ok(internal.includes(other), `falta el enlace a ${other}`);
    }
  });

  test(`${name}: el contacto es el mismo de la página de eliminación`, () => {
    assert.ok(hrefs(document).includes(`mailto:${supportEmail}`));
    assert.ok(document.body.textContent.includes(supportEmail));
  });

  test(`${name}: no usa los nombres anteriores`, () => {
    assert.match(document.title, /Platario/);
    const attributes = [...document.querySelectorAll("[alt], [content], [aria-label]")]
      .flatMap((node) => ["alt", "content", "aria-label"].map((key) => node.getAttribute(key) ?? ""));
    assert.doesNotMatch([document.documentElement.textContent, ...attributes].join("\n"), /easy\s+expenses|\bhogar(es)?\b/i);
  });

  test(`${name}: no ejecuta código ni carga recursos de otros sitios`, async () => {
    assert.equal(document.querySelector("script, iframe"), null);
    for (const node of document.querySelectorAll("[src], link[href]")) {
      await readFile(new URL(node.getAttribute("src") ?? node.getAttribute("href"), site));
    }
  });

  test(`${name}: mientras falten datos sigue marcada como borrador`, (t) => {
    const pending = [...document.querySelectorAll("[data-pendiente]")];
    for (const node of pending) {
      assert.match(node.textContent, /Pendiente/);
      t.diagnostic(`Pendiente en ${name}: ${node.dataset.pendiente}`);
    }
    if (pending.length === 0) return;
    assert.match(document.getElementById("borrador")?.textContent ?? "", /borrador/i);
    assert.equal(document.querySelector("meta[name=robots]")?.content, "noindex");
  });
}
