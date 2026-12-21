import type { BankAlertDraft } from "../parseBankAlert";

const normalizeMerchant = (merchant = "") =>
  merchant.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

// Civil minutes on a zone-free timeline, so 23:59 and 00:00 of the next day are 1 apart.
const civilMinutes = (date: string, time: string) =>
  Date.parse(`${date}T${time.slice(0, 5)}:00Z`) / 60_000;

/**
 * Whether two alerts from different sources (SMS vs push, or two bank apps)
 * describe the same movement. When in doubt it returns false: a repeated draft
 * can be discarded by hand, a lost movement cannot be recovered.
 */
export function isSameMovement(a: BankAlertDraft, b: BankAlertDraft): boolean {
  if (a.amountMinor === undefined || a.amountMinor !== b.amountMinor) return false;

  const details = [
    [normalizeMerchant(a.merchant), normalizeMerchant(b.merchant)],
    [a.accountHint?.suffix, b.accountHint?.suffix],
  ].filter(([x, y]) => x && y);
  if (details.some(([x, y]) => x !== y)) return false;

  if (a.civilTime && b.civilTime) {
    return Math.abs(civilMinutes(a.civilDate, a.civilTime) - civilMinutes(b.civilDate, b.civilTime)) <= 1;
  }
  // Without both times, the date alone is too weak: require a shared detail.
  return a.civilDate === b.civilDate && details.length > 0;
}
