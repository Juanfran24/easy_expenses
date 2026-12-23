import type { CurrencyCode } from "./currency";
import { formatMoney } from "./format";

// Always the same length, so it does not give away how large the amount is.
const MASK = "••••••";
// The mask with the currency symbol before it, but not a sign.
const MASKED_AMOUNT = new RegExp(`[^\\s+-]*\\s?${MASK}`, "gu");

/** `formatMoney` for hidden amounts: keeps the sign and the currency symbol only. */
export const maskMoney = (amountMinor: number, currency: CurrencyCode, locale?: string): string =>
  `${amountMinor < 0 ? "-" : ""}${formatMoney(0, currency, locale).replace(/\d[\d.,]*/, MASK)}`;

/** The same text for a screen reader, which would read the dots one by one. */
export const describeMaskedMoney = (text: string): string => text.replace(MASKED_AMOUNT, "monto oculto");

export const hasMaskedMoney = (text: string): boolean => text.includes(MASK);
