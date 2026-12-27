import { RecurrenceRule } from "../../models/Bill";
import { buildRecurrenceOccurrenceId, computeRecurrenceOccurrenceDates } from "./recurrenceEngine";

const BOGOTA = "America/Bogota";
const NEW_YORK = "America/New_York";

const isoDatesInTimeZone = (dates: Date[], timezone: string): string[] =>
  dates.map((date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(date)
      .replace(",", "")
  );

const rule = (overrides: Partial<RecurrenceRule> = {}): RecurrenceRule => ({
  frequency: "monthly",
  interval: 1,
  startsAt: new Date("2026-01-31T15:00:00.000Z"),
  endsAt: null,
  count: null,
  ...overrides,
});

describe("computeRecurrenceOccurrenceDates", () => {
  it("es idempotente: la misma regla y horizonte siempre produce la misma serie", () => {
    const params = { timezone: BOGOTA, horizonEnd: new Date("2026-06-01T00:00:00Z") };
    const r = rule();

    const first = computeRecurrenceOccurrenceDates(r, params);
    const second = computeRecurrenceOccurrenceDates(r, params);

    expect(first.map((d) => d.toISOString())).toEqual(second.map((d) => d.toISOString()));
    expect(first.length).toBeGreaterThan(0);
  });

  it("la primera ocurrencia es startsAt cuando el patrón (weekday/dayOfMonth) ya coincide con su calendario", () => {
    // 2026-01-31 es sábado (weekday=6): coincide con el propio startsAt.
    const r = rule({ frequency: "weekly", interval: 1, weekday: 6 });
    const dates = computeRecurrenceOccurrenceDates(r, {
      timezone: BOGOTA,
      horizonEnd: new Date("2026-03-01T00:00:00Z"),
    });
    expect(dates[0].toISOString()).toBe(r.startsAt.toISOString());
  });

  it("si weekday no coincide con el calendario de startsAt, la serie ancla en el primer weekday posterior (no en startsAt)", () => {
    // 2026-01-31 es sábado (6); se pide weekday=3 (miércoles) -> primera real 2026-02-04.
    const r = rule({ frequency: "weekly", interval: 1, weekday: 3 });
    const dates = computeRecurrenceOccurrenceDates(r, {
      timezone: BOGOTA,
      horizonEnd: new Date("2026-03-01T00:00:00Z"),
    });
    expect(isoDatesInTimeZone([dates[0]], BOGOTA)).toEqual(["2026-02-04 10:00"]);
  });

  describe("frecuencia semanal", () => {
    it("repite cada `interval` semanas en el weekday indicado", () => {
      // 2026-01-06 es martes (weekday=2).
      const r = rule({
        frequency: "weekly",
        interval: 2,
        weekday: 2,
        startsAt: new Date("2026-01-06T13:00:00.000Z"),
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2026-02-15T00:00:00Z"),
      });

      expect(isoDatesInTimeZone(dates, BOGOTA)).toEqual([
        "2026-01-06 08:00",
        "2026-01-20 08:00",
        "2026-02-03 08:00",
      ]);
    });

    it("cuando weekday no coincide con el de startsAt, ancla la serie al primer weekday >= startsAt", () => {
      // 2026-01-06 es martes; se pide viernes (weekday=5) -> primera ocurrencia el 2026-01-09.
      const r = rule({
        frequency: "weekly",
        interval: 1,
        weekday: 5,
        startsAt: new Date("2026-01-06T13:00:00.000Z"),
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2026-01-20T00:00:00Z"),
      });

      expect(isoDatesInTimeZone(dates, BOGOTA)).toEqual([
        "2026-01-09 08:00",
        "2026-01-16 08:00",
      ]);
    });
  });

  describe("frecuencia mensual — días 28 a 31", () => {
    it("recorta al último día real del mes y vuelve al día 31 cuando el mes lo permite (sin quedar atascado en 28)", () => {
      const r = rule({
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 31,
        startsAt: new Date("2026-01-31T15:00:00.000Z"),
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2026-05-01T00:00:00Z"),
      });

      // ene 31 -> feb 28 (2026 no es bisiesto) -> mar 31 -> abr 30.
      expect(isoDatesInTimeZone(dates, BOGOTA)).toEqual([
        "2026-01-31 10:00",
        "2026-02-28 10:00",
        "2026-03-31 10:00",
        "2026-04-30 10:00",
      ]);
    });

    it("día 29 en año bisiesto: usa el 29 en febrero cuando existe", () => {
      const r = rule({
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 29,
        startsAt: new Date("2028-01-29T15:00:00.000Z"),
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2028-03-01T00:00:00Z"),
      });

      expect(isoDatesInTimeZone(dates, BOGOTA)).toEqual([
        "2028-01-29 10:00",
        "2028-02-29 10:00", // 2028 sí es bisiesto
      ]);
    });

    it("cambio de año: intervalo cruza de diciembre a enero", () => {
      const r = rule({
        frequency: "monthly",
        interval: 2,
        dayOfMonth: 15,
        startsAt: new Date("2026-11-15T15:00:00.000Z"),
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2027-03-01T00:00:00Z"),
      });

      expect(isoDatesInTimeZone(dates, BOGOTA)).toEqual([
        "2026-11-15 10:00",
        "2027-01-15 10:00",
      ]);
    });
  });

  describe("frecuencia anual", () => {
    it("29 de febrero se recorta a 28 en años no bisiestos y vuelve a 29 en el siguiente bisiesto", () => {
      const r = rule({
        frequency: "yearly",
        interval: 1,
        startsAt: new Date("2028-02-29T15:00:00.000Z"),
        dayOfMonth: undefined,
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2032-06-01T00:00:00Z"),
      });

      expect(isoDatesInTimeZone(dates, BOGOTA)).toEqual([
        "2028-02-29 10:00",
        "2029-02-28 10:00",
        "2030-02-28 10:00",
        "2031-02-28 10:00",
        "2032-02-29 10:00",
      ]);
    });
  });

  describe("límites de la serie", () => {
    it("respeta endsAt: ninguna ocurrencia después de esa fecha", () => {
      const r = rule({
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 15,
        startsAt: new Date("2026-01-15T15:00:00.000Z"),
        endsAt: new Date("2026-03-20T00:00:00Z"),
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2026-12-01T00:00:00Z"),
      });
      expect(dates).toHaveLength(3); // ene, feb, mar
    });

    it("respeta count: nunca genera más ocurrencias que las pedidas", () => {
      const r = rule({
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 15,
        startsAt: new Date("2026-01-15T15:00:00.000Z"),
        count: 2,
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2026-12-01T00:00:00Z"),
      });
      expect(dates).toHaveLength(2);
    });

    it("respeta el horizonte: nada después de horizonEnd aunque la regla siga abierta", () => {
      const r = rule({
        frequency: "weekly",
        interval: 1,
        weekday: 3,
        startsAt: new Date("2026-01-07T13:00:00.000Z"), // miércoles
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: BOGOTA,
        horizonEnd: new Date("2026-01-21T00:00:00Z"),
      });
      // 90 días de horizonte en el caso real, aquí acotado a 2 semanas para la prueba.
      expect(dates).toHaveLength(2);
      expect(dates.every((d) => d <= new Date("2026-01-21T00:00:00Z"))).toBe(true);
    });
  });

  describe("cambio de horario (DST)", () => {
    it("preserva la hora local al cruzar el salto de primavera en America/New_York", () => {
      // 2026-03-08 es el domingo de salto de primavera en EE. UU. Un
      // semanal a las 10:00 hora local, empezando antes del salto, debe
      // seguir marcando las 10:00 locales después, aunque el offset UTC
      // cambie de -05:00 (EST) a -04:00 (EDT).
      const r = rule({
        frequency: "weekly",
        interval: 1,
        weekday: 0, // domingo
        startsAt: new Date("2026-03-01T15:00:00.000Z"), // 10:00 EST (UTC-5)
      });
      const dates = computeRecurrenceOccurrenceDates(r, {
        timezone: NEW_YORK,
        horizonEnd: new Date("2026-03-22T00:00:00Z"),
      });

      expect(isoDatesInTimeZone(dates, NEW_YORK)).toEqual([
        "2026-03-01 10:00",
        "2026-03-08 10:00", // día del salto: sigue siendo 10:00 local
        "2026-03-15 10:00",
      ]);
      // El offset real cambió: el 15 de marzo en UTC ya no son las 15:00.
      expect(dates[2].toISOString()).toBe("2026-03-15T14:00:00.000Z");
      expect(dates[0].toISOString()).toBe("2026-03-01T15:00:00.000Z");
    });
  });
});

describe("buildRecurrenceOccurrenceId", () => {
  it("mantiene el día civil si el horario de verano elimina la hora del ciclo", () => {
    const timezone = "America/Santiago";
    const dates = computeRecurrenceOccurrenceDates({
      frequency: "weekly", interval: 1, count: 2, startsAt: new Date("2026-08-30T04:30:00.000Z"),
    }, { timezone, horizonEnd: new Date("2026-09-08T00:00:00.000Z") });
    expect(dates.map((date) => date.toISOString())).toEqual([
      "2026-08-30T04:30:00.000Z", "2026-09-06T04:30:00.000Z",
    ]);
  });
  it("es determinista para la misma regla y fecha (misma clave de calendario en la zona del espacio)", () => {
    const date = new Date("2026-03-15T14:00:00.000Z");
    const first = buildRecurrenceOccurrenceId("bill-1", date, NEW_YORK);
    const second = buildRecurrenceOccurrenceId("bill-1", date, NEW_YORK);
    expect(first).toBe(second);
    expect(first).toBe("bill-1_2026-03-15");
  });

  it("distintos parentId o distintas fechas producen ids distintos", () => {
    const date = new Date("2026-03-15T14:00:00.000Z");
    expect(buildRecurrenceOccurrenceId("bill-1", date, NEW_YORK)).not.toBe(
      buildRecurrenceOccurrenceId("bill-2", date, NEW_YORK)
    );
    expect(buildRecurrenceOccurrenceId("bill-1", date, NEW_YORK)).not.toBe(
      buildRecurrenceOccurrenceId("bill-1", new Date("2026-03-16T14:00:00.000Z"), NEW_YORK)
    );
  });

  it("la clave de calendario usa la zona del espacio, no UTC: la misma fecha puede caer en días distintos según la zona", () => {
    // 2026-03-16T02:00:00Z es 2026-03-15 22:00 en New York (UTC-4) pero
    // 2026-03-15 21:00 en Bogotá (UTC-5) — mismo día en ambas en este caso;
    // se elige una hora que sí cruce medianoche en al menos una zona.
    const date = new Date("2026-03-16T04:30:00.000Z");
    // New York (UTC-4 en DST): 2026-03-16 00:30 -> día 16.
    // Bogotá (UTC-5, sin DST): 2026-03-15 23:30 -> día 15.
    expect(buildRecurrenceOccurrenceId("bill-1", date, NEW_YORK)).toBe("bill-1_2026-03-16");
    expect(buildRecurrenceOccurrenceId("bill-1", date, BOGOTA)).toBe("bill-1_2026-03-15");
  });
});
