import { formatDay, formatMonth, formatDayInSentence, formatDayTime, formatShortDay, formatTime } from "./dateFormat";

const zone = "America/Bogota";

it("usa un solo formato para el día", () => {
  expect(formatDay(new Date("2026-12-23T01:07:00Z"), zone)).toBe("22 dic. 2026");
  expect(formatShortDay(new Date("2026-09-05T15:00:00Z"), zone)).toBe("5 sept.");
});

it("dentro de una frase solo añade el año cuando no es el actual", () => {
  jest.useFakeTimers({ now: new Date("2026-12-22T12:00:00Z") });
  expect(formatDayInSentence(new Date("2026-12-20T15:00:00Z"), zone)).toBe("20 de dic.");
  expect(formatDayInSentence(new Date("2027-01-05T15:00:00Z"), zone)).toBe("5 de ene. de 2027");
  jest.useRealTimers();
});

it("escribe el mes de un periodo", () => {
  expect(formatMonth("2026-12")).toBe("Dic. 2026");
  expect(formatMonth("2027-01")).toBe("Ene. 2027");
});

it("escribe la hora con a. m. y p. m., también a medianoche y a mediodía", () => {
  expect(formatTime(new Date("2026-12-23T01:07:00Z"), zone)).toBe("8:07 p. m.");
  expect(formatTime(new Date("2026-12-22T05:00:00Z"), zone)).toBe("12:00 a. m.");
  expect(formatTime(new Date("2026-12-22T17:00:00Z"), zone)).toBe("12:00 p. m.");
});

it("respeta la zona del espacio aunque cambie el día", () => {
  const instant = new Date("2026-12-23T01:07:00Z");
  expect(formatDayTime(instant, zone)).toBe("22 dic. 2026, 8:07 p. m.");
  expect(formatDayTime(instant, "Europe/Madrid")).toBe("23 dic. 2026, 2:07 a. m.");
});
