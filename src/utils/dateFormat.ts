// The only date format in the app: «22 dic. 2026». Intl is not used for the month
// because its es-CO output changes between engines («22 de dic de 2026», «22/12/2026»).
const months = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."];

/** One Intl formatter per time zone: creating one for every movement took seconds with a long history. */
export const formatterByZone = (locale: string, options: Intl.DateTimeFormatOptions) => {
  const byZone = new Map<string, Intl.DateTimeFormat>();
  return (timeZone?: string) => {
    // The device's zone can change while the app is open, so that formatter is not kept.
    if (timeZone === undefined) return new Intl.DateTimeFormat(locale, options);
    const formatter = byZone.get(timeZone) ?? new Intl.DateTimeFormat(locale, { ...options, timeZone });
    byZone.set(timeZone, formatter);
    return formatter;
  };
};

const dayFormatter = formatterByZone("en-US", { year: "numeric", month: "numeric", day: "numeric" });
const timeFormatter = formatterByZone("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

const civilDay = (date: Date, timeZone?: string) => {
  const parts = dayFormatter(timeZone).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: months[read("month") - 1], day: read("day") };
};

/** «22 dic. 2026». Without `timeZone` it uses the device's. */
export const formatDay = (date: Date, timeZone?: string) => {
  const { day, month, year } = civilDay(date, timeZone);
  return `${day} ${month} ${year}`;
};

/** «22 dic.», for lists where the year is already clear. */
export const formatShortDay = (date: Date, timeZone?: string) => {
  const { day, month } = civilDay(date, timeZone);
  return `${day} ${month}`;
};

/** «20 de dic.», inside a sentence. It adds the year only when it is not the current one. */
export const formatDayInSentence = (date: Date, timeZone?: string) => {
  const { day, month, year } = civilDay(date, timeZone);
  const suffix = year === civilDay(new Date(), timeZone).year ? "" : ` de ${year}`;
  return `${day} de ${month}${suffix}`;
};

const longMonths = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const monthIndex = (periodKey: string) => Number(periodKey.slice(5, 7)) - 1;

/** «diciembre», from a «2026-12» period key. */
export const monthName = (periodKey: string) => longMonths[monthIndex(periodKey)];
/** «dic.» */
export const shortMonthName = (periodKey: string) => months[monthIndex(periodKey)];
/** «Dic.», for chart axes. */
export const monthAxisLabel = (periodKey: string) => {
  const name = shortMonthName(periodKey);
  return name.charAt(0).toUpperCase() + name.slice(1);
};
/** «Dic. 2026» */
export const formatMonth = (periodKey: string) => `${monthAxisLabel(periodKey)} ${periodKey.slice(0, 4)}`;

/** «8:07 p. m.» */
export const formatTime = (date: Date, timeZone?: string) => {
  const parts = timeFormatter(timeZone).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${read("hour")}:${read("minute")} ${read("dayPeriod").toUpperCase() === "AM" ? "a. m." : "p. m."}`;
};

export const formatDayTime = (date: Date, timeZone?: string) => `${formatDay(date, timeZone)}, ${formatTime(date, timeZone)}`;
