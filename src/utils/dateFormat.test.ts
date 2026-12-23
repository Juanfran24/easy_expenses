import { formatDay, formatDayTime, formatShortDay, formatTime } from "./dateFormat";

const zone = "America/Bogota";

it("usa un solo formato para el día", () => {
  expect(formatDay(new Date("2026-12-23T01:07:00Z"), zone)).toBe("22 dic. 2026");
  expect(formatShortDay(new Date("2026-09-05T15:00:00Z"), zone)).toBe("5 sept.");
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
