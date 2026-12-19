export const formatBillDate = (date: Date, timezone: string): string =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: timezone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

export const formatBillOriginalDue = (dueAt: Date, timezone: string): string =>
  `Vencimiento original: ${formatBillDate(dueAt, timezone)}`;
