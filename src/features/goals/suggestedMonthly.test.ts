import { suggestedMonthlyMinor } from "./suggestedMonthly";

const now = new Date(2026, 11, 24);

it.each([
  ["trece meses completos", 2_950_000, new Date(2028, 1, 3), 227_000],
  ["el mismo día del mes cuenta entero", 1_200_000, new Date(2027, 11, 24), 100_000],
  ["un día antes, un mes menos", 1_100_000, new Date(2027, 11, 23), 100_000],
  ["montos pequeños", 25, new Date(2027, 1, 24), 13],
])("reparte lo que falta entre los meses que quedan: %s", (_name, remaining, target, expected) => {
  expect(suggestedMonthlyMinor(remaining, target, now)).toBe(expected);
});

it.each([
  ["sin fecha", 100, null],
  ["fecha pasada", 100, new Date(2026, 10, 1)],
  ["menos de dos meses", 100, new Date(2027, 1, 23)],
  ["ya completa", 0, new Date(2028, 1, 1)],
])("no sugiere nada: %s", (_name, remaining, target) => {
  expect(suggestedMonthlyMinor(remaining, target, now)).toBeNull();
});
