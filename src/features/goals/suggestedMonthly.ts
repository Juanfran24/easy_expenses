const wholeMonthsUntil = (target: Date, now: Date) =>
  (target.getFullYear() - now.getFullYear()) * 12 + target.getMonth() - now.getMonth()
  - (target.getDate() < now.getDate() ? 1 : 0);

/**
 * What to put aside each month to arrive on time, rounded up to three significant digits because it is only a guide.
 * With less than two months left it says nothing: it would repeat the amount that is missing.
 */
export const suggestedMonthlyMinor = (
  remainingMinor: number,
  targetDate: Date | null | undefined,
  now: Date = new Date(),
): number | null => {
  const months = targetDate ? wholeMonthsUntil(targetDate, now) : 0;
  if (months < 2 || remainingMinor <= 0) return null;
  const exact = remainingMinor / months;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(exact)) - 2);
  return Math.ceil(exact / step) * step;
};
