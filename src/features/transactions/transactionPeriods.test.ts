import { resolvePeriodRange } from "./transactionPeriods";

describe("resolvePeriodRange", () => {
  const now = new Date("2026-08-13T15:30:00");

  it('"all" no acota fechas', () => {
    expect(resolvePeriodRange("all", now)).toEqual({});
  });

  it('"thisMonth" cubre desde el día 1 hasta el último día del mes actual', () => {
    const { startAt, endAt } = resolvePeriodRange("thisMonth", now);

    expect(startAt).toEqual(new Date(2026, 7, 1, 0, 0, 0, 0));
    expect(endAt).toEqual(new Date(2026, 7, 31, 23, 59, 59, 999));
  });

  it('"lastMonth" cubre el mes calendario anterior completo', () => {
    const { startAt, endAt } = resolvePeriodRange("lastMonth", now);

    expect(startAt).toEqual(new Date(2026, 6, 1, 0, 0, 0, 0));
    expect(endAt).toEqual(new Date(2026, 6, 31, 23, 59, 59, 999));
  });

  it('"lastMonth" en enero retrocede al diciembre del año anterior', () => {
    const january = new Date("2026-01-15T10:00:00");
    const { startAt, endAt } = resolvePeriodRange("lastMonth", january);

    expect(startAt).toEqual(new Date(2025, 11, 1, 0, 0, 0, 0));
    expect(endAt).toEqual(new Date(2025, 11, 31, 23, 59, 59, 999));
  });

  it('"thisMonth" usa el periodo compartido como ancla cuando está definido', () => {
    const { startAt, endAt } = resolvePeriodRange("thisMonth", now, "2025-11");

    expect(startAt).toEqual(new Date(2025, 10, 1, 0, 0, 0, 0));
    expect(endAt).toEqual(new Date(2025, 10, 30, 23, 59, 59, 999));
  });

  it('"lastMonth" cruza al año anterior desde enero del periodo compartido', () => {
    const { startAt, endAt } = resolvePeriodRange("lastMonth", now, "2026-01");

    expect(startAt).toEqual(new Date(2025, 11, 1, 0, 0, 0, 0));
    expect(endAt).toEqual(new Date(2025, 11, 31, 23, 59, 59, 999));
  });

  it('"last30Days" va de "ahora - 30 días" a "ahora"', () => {
    const { startAt, endAt } = resolvePeriodRange("last30Days", now);

    expect(endAt).toEqual(now);
    expect(startAt).toEqual(new Date("2026-07-14T15:30:00"));
  });
});
