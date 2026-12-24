import type { RecurrenceRule } from "../../models/Bill";
import { continueRecurrence, cycleAfterEdit, restartRecurrence } from "./continueRecurrence";
import { computeRecurrenceOccurrenceDates } from "./recurrenceEngine";

const TZ = "America/Bogota";
const at = (day: string) => new Date(`${day}T15:00:00.000Z`);
const now = at("2026-05-01");
const monthly = (overrides: Partial<RecurrenceRule> = {}): RecurrenceRule => ({
  frequency: "monthly", interval: 1, dayOfMonth: 5, startsAt: at("2026-01-05"), endsAt: null, count: null, ...overrides,
});
const days = (rule: RecurrenceRule, end = "2099-01-01") =>
  computeRecurrenceOccurrenceDates(rule, { timezone: TZ, horizonEnd: at(end) }).map((date) => date.toISOString().slice(0, 10));
// Van cuatro pagos (enero a abril) y se edita el quinto.
const edit = (previous: RecurrenceRule | null, next: RecurrenceRule, occurrence = { dueAt: at("2026-05-05"), status: "scheduled" as "scheduled" | "paid" }) =>
  continueRecurrence({ previous, next, occurrence, timezone: TZ, now });

describe("continueRecurrence", () => {
  const twelve = monthly({ count: 12 });

  it("con la misma repetición conserva el comienzo, aunque se mueva la fecha de este pago", () => {
    expect(edit(twelve, monthly({ count: 12, startsAt: at("2026-05-09") }))).toEqual(twelve);
  });

  it.each([
    [6, ["2026-05-05", "2026-06-05"]],
    [15, ["2026-05-05", "2026-06-05", "2026-07-05", "2026-08-05", "2026-09-05", "2026-10-05", "2026-11-05", "2026-12-05", "2027-01-05", "2027-02-05", "2027-03-05"]],
    [3, []],
  ])("al cambiar el total a %i cuenta los que ya pasaron", (count, remaining) => {
    const next = edit(twelve, monthly({ count, startsAt: at("2026-05-05") }));
    expect(next.count).toBe(count);
    expect(days(next).filter((day) => day >= "2026-05-01")).toEqual(remaining);
  });

  it("un total nuevo en una serie sin fin se cuenta desde este pago", () => {
    expect(days(edit(monthly(), monthly({ count: 3, startsAt: at("2026-05-05") })))).toEqual(["2026-05-05", "2026-06-05", "2026-07-05"]);
  });

  it("al cambiar la frecuencia sigue desde este pago con los que faltan, sin fechas pasadas", () => {
    const next = edit(twelve, { frequency: "weekly", interval: 1, weekday: 2, startsAt: at("2026-05-05"), endsAt: null, count: 12 });
    expect(next.count).toBe(8);
    expect(days(next)[0]).toBe("2026-05-05");
    expect(days(next)).toHaveLength(8);
  });

  it.each(["scheduled", "paid"] as const)("al cambiar la frecuencia desde un pago antiguo (%s) solo genera lo posterior a hoy", (status) => {
    const next = edit(twelve, { frequency: "weekly", interval: 2, weekday: 1, startsAt: at("2026-04-06"), endsAt: null, count: 12 },
      { dueAt: at("2026-04-05"), status });
    // Cada dos semanas desde el 6 de abril: 20 de abril, 4 de mayo.
    expect(days(next)[0]).toBe("2026-05-04");
    expect(days(next)).toHaveLength(8);
  });

  it("si no quedan pagos, la serie termina en este sin volver a empezar", () => {
    const next = edit(twelve, { frequency: "weekly", interval: 1, weekday: 5, startsAt: at("2026-04-05"), endsAt: null, count: 4 },
      { dueAt: at("2026-04-05"), status: "scheduled" });
    expect(days(next)).toEqual([]);
    expect(next.endsAt! >= next.startsAt).toBe(true);
  });

  it("volver a repetir desde un pago antiguo no crea vencidos, y desde uno por venir empieza en él", () => {
    expect(days(edit(null, monthly({ startsAt: at("2026-01-05") }), { dueAt: at("2026-01-05"), status: "paid" }), "2026-07-01"))
      .toEqual(["2026-05-05", "2026-06-05"]);
    expect(edit(null, monthly({ startsAt: at("2026-05-09"), count: 3 }))).toEqual(monthly({ startsAt: at("2026-05-09"), count: 3 }));
    // Este también es uno de los tres.
    expect(edit(null, monthly({ startsAt: at("2026-04-05"), count: 3 }), { dueAt: at("2026-04-05"), status: "scheduled" }).count).toBe(2);
  });
});

it("empezar desde esta fecha tampoco reinicia el total", () => {
  const next = monthly({ count: 12, startsAt: at("2026-05-20") });
  expect(restartRecurrence(monthly({ count: 12 }), next, at("2026-05-05"), TZ)).toEqual({ ...next, count: 8 });
});

describe("cycleAfterEdit", () => {
  const rule = monthly();
  it("mover solo la fecha conserva la original mientras la serie la siga generando", () => {
    expect(cycleAfterEdit(at("2026-05-05"), at("2026-05-09"), rule, TZ)).toEqual(at("2026-05-05"));
  });
  it("si la serie ya no la genera, pasa a la fecha nueva", () => {
    expect(cycleAfterEdit(at("2026-05-05"), at("2026-05-10"), monthly({ dayOfMonth: 10 }), TZ)).toEqual(at("2026-05-10"));
  });
});
