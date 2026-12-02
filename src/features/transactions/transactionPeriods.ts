// S-05.6: presets de periodo para la lista de transacciones v2. Un preset,
// no un selector de rango libre (anexo §8.4 solo pide "filtros de periodo",
// el plan no exige un calendario de rango — eso queda para cuando exista una
// necesidad real). `resolvePeriodRange` es pura (recibe `now`) para que las
// pruebas fijen una fecha exacta sin depender del reloj del sistema.
export type TransactionPeriodPreset = "all" | "thisMonth" | "lastMonth" | "last30Days";

export interface TransactionDateRange {
  startAt?: Date;
  endAt?: Date;
  endBefore?: Date;
}

export const resolveBudgetMonthRange = (
  periodKey: string,
  timezone: string,
): TransactionDateRange => {
  const [year, month] = periodKey.split("-").map(Number);
  const formatter = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "numeric",
  });
  const monthStart = (month0: number) => {
    const utc = new Date(Date.UTC(year, month0, 1));
    const target = utc.getUTCFullYear() * 12 + utc.getUTCMonth();
    // Acota el cambio de mes alrededor de medianoche UTC y aplica el
    // calendario del espacio, incluso si cambia el offset entre los límites.
    const dayMs = 86_400_000;
    let low = utc.getTime() - dayMs;
    let high = utc.getTime() + dayMs;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      const parts = formatter.formatToParts(new Date(mid));
      const localYear = Number(parts.find(({ type }) => type === "year")?.value);
      const localMonth = Number(parts.find(({ type }) => type === "month")?.value);
      if (localYear * 12 + localMonth - 1 < target) low = mid + 1;
      else high = mid;
    }
    return new Date(low);
  };

  return { startAt: monthStart(month - 1), endBefore: monthStart(month) };
};

export const TRANSACTION_PERIOD_OPTIONS: { label: string; value: TransactionPeriodPreset }[] = [
  { label: "Todos", value: "all" },
  { label: "Este mes", value: "thisMonth" },
  { label: "Mes anterior", value: "lastMonth" },
  { label: "Últimos 30 días", value: "last30Days" },
];

export const resolvePeriodRange = (
  preset: TransactionPeriodPreset,
  now: Date = new Date(),
  currentPeriodKey?: string | null
): TransactionDateRange => {
  let anchorYear = now.getFullYear();
  let anchorMonth0 = now.getMonth();
  if (currentPeriodKey !== undefined && currentPeriodKey !== null) {
    const [year, month] = currentPeriodKey.split("-");
    anchorYear = Number(year);
    anchorMonth0 = Number(month) - 1;
  }

  switch (preset) {
    case "thisMonth":
      return {
        startAt: new Date(anchorYear, anchorMonth0, 1, 0, 0, 0, 0),
        endAt: new Date(anchorYear, anchorMonth0 + 1, 0, 23, 59, 59, 999),
      };
    case "lastMonth":
      return {
        startAt: new Date(anchorYear, anchorMonth0 - 1, 1, 0, 0, 0, 0),
        endAt: new Date(anchorYear, anchorMonth0, 0, 23, 59, 59, 999),
      };
    case "last30Days": {
      const startAt = new Date(now);
      startAt.setDate(startAt.getDate() - 30);
      return { startAt, endAt: now };
    }
    case "all":
    default:
      return {};
  }
};
