// The only date format in the app: «22 dic. 2026». Intl is not used for the month
// because its es-CO output changes between engines («22 de dic de 2026», «22/12/2026»).
const months = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."];

const civilDay = (date: Date, timeZone?: string) => {
  const parts = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "numeric", day: "numeric", timeZone }).formatToParts(date);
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

/** «8:07 p. m.» */
export const formatTime = (date: Date, timeZone?: string) => {
  const parts = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${read("hour")}:${read("minute")} ${read("dayPeriod").toUpperCase() === "AM" ? "a. m." : "p. m."}`;
};

export const formatDayTime = (date: Date, timeZone?: string) => `${formatDay(date, timeZone)}, ${formatTime(date, timeZone)}`;
