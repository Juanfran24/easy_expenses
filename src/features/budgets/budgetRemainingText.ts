export const budgetRemainingLabel = (remainingMinor: number) =>
  remainingMinor < 0 ? "Te pasaste por" : remainingMinor === 0 ? "Llegaste al límite" : "Te quedan";

/** How much is left of a budget, in the same words on every screen. */
export const budgetRemainingText = (remainingMinor: number, format: (minor: number) => string) =>
  remainingMinor === 0
    ? budgetRemainingLabel(0)
    : `${budgetRemainingLabel(remainingMinor)} ${format(Math.abs(remainingMinor))}`;
