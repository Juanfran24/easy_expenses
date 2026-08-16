import { dateKeyInTimeZone } from "../../utils";
import { FinanceTransaction } from "../../models/FinanceTransaction";

export interface TransactionListSection {
  key: string;
  label: string;
  data: FinanceTransaction[];
}

// "Hoy"/"Ayer" restan un día en tiempo absoluto (24h), no en componentes
// civiles — mismo criterio ya usado por `resolvePeriodRange` (last30Days)
// para offsets de calendario: no es DST-safe en el borde exacto de un
// cambio de horario, pero el único espacio real de este proyecto
// (America/Bogota) no tiene DST, así que el caso no se ejercita hoy.
const formatSectionLabel = (dateKey: string, timezone: string, now: Date): string => {
  const todayKey = dateKeyInTimeZone(now, timezone);
  if (dateKey === todayKey) return "Hoy";

  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (dateKey === dateKeyInTimeZone(yesterday, timezone)) return "Ayer";

  const [year, month, day] = dateKey.split("-").map(Number);
  const sameYear = year === Number(todayKey.slice(0, 4));
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "long",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
};

// Anexo §8.4: "lista virtualizada y agrupada por fecha". Asume que
// `transactions` ya llega ordenada (por `occurredAt`, en cualquiera de las
// dos direcciones que soporta `listTransactionsPage#order`) — solo abre una
// sección nueva cuando la clave de día cambia respecto de la anterior, no
// reordena ni reagrupa fechas repetidas en distintos puntos del arreglo.
export const groupTransactionsByDate = (
  transactions: FinanceTransaction[],
  timezone: string,
  now: Date = new Date()
): TransactionListSection[] => {
  const sections: TransactionListSection[] = [];

  transactions.forEach((transaction) => {
    const key = dateKeyInTimeZone(transaction.occurredAt, timezone);
    const currentSection = sections[sections.length - 1];
    if (!currentSection || currentSection.key !== key) {
      sections.push({ key, label: formatSectionLabel(key, timezone, now), data: [transaction] });
    } else {
      currentSection.data.push(transaction);
    }
  });

  return sections;
};
