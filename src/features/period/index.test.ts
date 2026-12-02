import { resolveActivePeriodKey } from ".";

describe("resolveActivePeriodKey", () => {
  it("devuelve el periodo guardado sin depender de now", () => {
    expect(
      resolveActivePeriodKey(
        "2025-12",
        "America/Bogota",
        new Date("2026-08-15T12:00:00.000Z")
      )
    ).toBe("2025-12");
  });

  it("calcula el periodo actual en la zona horaria cuando no hay uno guardado", () => {
    const now = new Date("2026-09-01T03:00:00.000Z");

    expect(resolveActivePeriodKey(null, "America/Bogota", now)).toBe("2026-08");
    expect(resolveActivePeriodKey(null, "Asia/Tokyo", now)).toBe("2026-09");
  });
});
