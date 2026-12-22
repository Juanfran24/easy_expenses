import { readFileSync } from "node:fs";
import path from "node:path";

import { BANKS } from "./banks";

// The native list decides what may be read, the manifest what can be seen as
// installed, and BANKS what is offered: a bank missing from one would fail silently.
const ANDROID = path.resolve(__dirname, "../../../../modules/bank-alerts/android/src/main");
const packagesIn = (file: string, pattern: RegExp) =>
  [...readFileSync(path.join(ANDROID, file), "utf8").matchAll(pattern)].map(([, name]) => name);
const packages = BANKS.map(({ packageName }) => packageName);

it("ofrece los mismos paquetes que la lista nativa", () => {
  expect(packagesIn("java/expo/modules/bankalerts/BankCatalog.kt", /^\s*"([\w.]+)",?$/gm).sort()).toEqual([...packages].sort());
});

it("ofrece los mismos paquetes que declara el manifiesto", () => {
  expect(packagesIn("AndroidManifest.xml", /<package android:name="([^"]+)"/g).sort()).toEqual([...packages].sort());
});

it("mantiene el orden, los nombres y el estado de la spec", () => {
  expect(BANKS.map(({ name, trial }) => [name, trial])).toEqual([
    ["Nequi", false], ["Nu", false], ["Bancolombia", true], ["Davivienda", true], ["DaviPlata", true],
    ["dale!", true], ["BBVA", true], ["Banco de Bogotá", true], ["Lulo bank", true], ["Banco W", true],
  ]);
});
