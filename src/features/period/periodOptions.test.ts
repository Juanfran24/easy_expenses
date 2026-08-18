import { buildPeriodOptions } from "./periodOptions";

describe("buildPeriodOptions", () => {
  it("ancla el mes actual a la zona horaria del espacio", () => {
    const now = new Date("2026-09-01T03:00:00.000Z");

    expect(buildPeriodOptions("America/Bogota", now)[2].value).toBe("2026-08");
    expect(buildPeriodOptions("Asia/Tokyo", now)[2].value).toBe("2026-09");
  });

  it("cruza el año desde septiembre hasta marzo alrededor de noviembre", () => {
    const options = buildPeriodOptions("UTC", new Date("2026-11-15T12:00:00.000Z"));

    expect(options.map((option) => option.value)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
    ]);
  });

  it("genera etiquetas en español con inicial mayúscula", () => {
    const options = buildPeriodOptions("America/Bogota", new Date("2026-08-15T12:00:00.000Z"));

    expect(options[2]).toEqual({ label: "Agosto de 2026", value: "2026-08" });
    expect(options.every((option) => /^[A-ZÁÉÍÓÚÑ]/.test(option.label))).toBe(true);
  });
});
