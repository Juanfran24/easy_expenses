import { dateKeyInTimeZone } from "../../utils";
import { resolveRecurrenceStart } from "./resolveRecurrenceStart";

const TIMEZONE = "America/Bogota";
const key = (date: Date) => dateKeyInTimeZone(date, TIMEZONE);
const occurredAt = new Date("2026-08-16T15:00:00.000Z"); // domingo 16, 10:00

describe("resolveRecurrenceStart", () => {
  it("mueve una recurrencia mensual coincidente al siguiente mes", () => {
    expect(
      key(resolveRecurrenceStart({ frequency: "monthly", interval: 1, dayOfMonth: 16 }, occurredAt, TIMEZONE))
    ).toBe("2026-09-16");
  });

  it("mueve una recurrencia semanal coincidente siete días", () => {
    expect(
      key(resolveRecurrenceStart({ frequency: "weekly", interval: 1, weekday: 0 }, occurredAt, TIMEZONE))
    ).toBe("2026-08-23");
  });

  it("mueve una recurrencia anual coincidente al siguiente año", () => {
    expect(
      key(resolveRecurrenceStart({ frequency: "yearly", interval: 1 }, occurredAt, TIMEZONE))
    ).toBe("2027-08-16");
  });

  it("conserva la ocurrencia cercana cuando el ancla no coincide con hoy", () => {
    expect(
      key(resolveRecurrenceStart({ frequency: "monthly", interval: 1, dayOfMonth: 20 }, occurredAt, TIMEZONE))
    ).toBe("2026-08-20");
  });

  it("respeta intervalos semanales mayores que uno", () => {
    expect(
      key(resolveRecurrenceStart({ frequency: "weekly", interval: 2, weekday: 0 }, occurredAt, TIMEZONE))
    ).toBe("2026-08-30");
  });

  it("respeta intervalos mensuales mayores que uno", () => {
    expect(
      key(resolveRecurrenceStart({ frequency: "monthly", interval: 3, dayOfMonth: 16 }, occurredAt, TIMEZONE))
    ).toBe("2026-11-16");
  });
});
