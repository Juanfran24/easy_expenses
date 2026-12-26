import { dateKeyInTimeZone } from "../../utils";
import { nextRepeat, type RepeatFrequency } from "./nextRepeat";

const TZ = "America/Bogota";
const next = (frequency: RepeatFrequency, occurred: string, now = occurred) =>
  dateKeyInTimeZone(nextRepeat(frequency, new Date(occurred), TZ, new Date(now)).startsAt, TZ);

it.each([
  ["weekly", "2026-12-23T15:00:00Z", "2026-12-30"],
  ["monthly", "2026-12-23T15:00:00Z", "2027-01-23"],
  ["yearly", "2026-12-23T15:00:00Z", "2027-12-23"],
  ["monthly", "2027-01-31T15:00:00Z", "2027-02-28"],
] as const)("%s desde %s sigue el %s", (frequency, occurred, expected) => {
  expect(next(frequency, occurred)).toBe(expected);
});

it("usa el día del espacio, no el del reloj universal", () => {
  // 23 dic, 21:00 en Bogotá: ya es 24 en UTC.
  expect(next("monthly", "2026-12-24T02:00:00Z")).toBe("2027-01-23");
  expect(next("weekly", "2026-12-24T02:00:00Z")).toBe("2026-12-30");
});

it("un gasto antiguo no crea pagos vencidos", () => {
  expect(next("monthly", "2026-09-10T15:00:00Z", "2026-12-23T15:00:00Z")).toBe("2027-01-10");
  expect(next("yearly", "2024-03-05T15:00:00Z", "2026-12-23T15:00:00Z")).toBe("2027-03-05");
});

it("si toca hoy, queda para hoy", () => {
  expect(next("monthly", "2026-11-23T15:00:00Z", "2026-12-23T15:00:00Z")).toBe("2026-12-23");
});
