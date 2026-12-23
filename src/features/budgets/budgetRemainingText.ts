/** How much is left of a budget, in the same words on every screen. */
export const budgetRemainingText = (remainingMinor: number, format: (minor: number) => string) =>
  remainingMinor < 0 ? `Te pasaste por ${format(-remainingMinor)}`
    : remainingMinor === 0 ? "Llegaste al límite"
    : `Te quedan ${format(remainingMinor)}`;
