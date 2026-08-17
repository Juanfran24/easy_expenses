import { periodKeyInTimeZone } from "../../utils";

export interface PeriodOption {
  label: string;
  value: string; // periodKey "YYYY-MM"
}

// Ventana fija de 2 meses atrás a 4 meses adelante del periodo actual
// (según la zona horaria del ESPACIO, no un selector de calendario libre,
// el anexo no pide un selector de rango arbitrario, y construir uno
// sería alcance mayor al de esta ficha). Aritmética pura sobre año/mes
// (0-indexado internamente), sin ninguna conversión de zona horaria más
// allá de anclar el mes/año actuales una sola vez con periodKeyInTimeZone.
export const buildPeriodOptions = (
  timezone: string,
  now: Date = new Date()
): PeriodOption[] => {
  const currentPeriodKey = periodKeyInTimeZone(now, timezone);
  const [currentYearStr, currentMonthStr] = currentPeriodKey.split("-");
  const currentYear = Number(currentYearStr);
  const currentMonth0 = Number(currentMonthStr) - 1;

  const options: PeriodOption[] = [];
  for (let offset = -2; offset <= 4; offset += 1) {
    const totalMonths0 = currentYear * 12 + currentMonth0 + offset;
    const year = Math.floor(totalMonths0 / 12);
    const month0 = ((totalMonths0 % 12) + 12) % 12;
    const value = `${year}-${String(month0 + 1).padStart(2, "0")}`;
    // Ancla a mediodía UTC y formatea forzando UTC: evita que un dispositivo
    // en huso negativo lea el día anterior al renderizar la fecha ancla.
    const rawLabel = new Date(Date.UTC(year, month0, 1, 12)).toLocaleDateString("es-CO", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    options.push({ label, value });
  }
  return options;
};
