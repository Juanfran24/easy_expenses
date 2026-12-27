const formatter = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });

export function monthLabel(periodKey: string) {
  const [year, month] = periodKey.split("-").map(Number);
  const text = formatter.format(new Date(Date.UTC(year, month - 1, 1, 12)));
  return text.charAt(0).toUpperCase() + text.slice(1);
}
