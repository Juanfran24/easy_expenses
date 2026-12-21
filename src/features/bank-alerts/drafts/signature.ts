import type { BankAlertDraft } from "../parseBankAlert";

const normalizeMerchant = (merchant = "") =>
  merchant.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

// Civil minutes on a zone-free timeline, so 23:59 and 00:00 of the next day are 1 apart.
const civilMinutes = (date: string, time: string) =>
  Date.parse(`${date}T${time.slice(0, 5)}:00Z`) / 60_000;

type Comparison = "equal" | "conflict" | "unknown";

function compareMerchants(a: BankAlertDraft, b: BankAlertDraft): Comparison {
  const [x, y] = [normalizeMerchant(a.merchant), normalizeMerchant(b.merchant)];
  if (!x || !y) return "unknown";
  return x === y ? "equal" : "conflict";
}

// The two ends of one transfer name different accounts: with different roles,
// different suffixes prove nothing and equal ones cannot be the same movement.
function compareAccounts({ accountHint: a }: BankAlertDraft, { accountHint: b }: BankAlertDraft): Comparison {
  if (!a?.suffix || !b?.suffix) return "unknown";
  if (a.role === b.role) return a.suffix === b.suffix ? "equal" : "conflict";
  return a.suffix === b.suffix ? "conflict" : "unknown";
}

/** How close two alerts are: `minutes` is Infinity when either has no time. */
export type MovementMatch = { minutes: number; sharesDetail: boolean };

/**
 * Compares two alerts from different sources (SMS vs push, or two bank apps).
 * Returns null unless they describe the same movement. When in doubt it is
 * null: a repeated draft can be discarded, a lost movement cannot be recovered.
 */
export function matchMovement(a: BankAlertDraft, b: BankAlertDraft): MovementMatch | null {
  if (a.amountMinor === undefined || a.amountMinor !== b.amountMinor) return null;

  const details = [compareMerchants(a, b), compareAccounts(a, b)];
  if (details.includes("conflict")) return null;
  const sharesDetail = details.includes("equal");

  if (a.civilTime && b.civilTime) {
    const minutes = Math.abs(civilMinutes(a.civilDate, a.civilTime) - civilMinutes(b.civilDate, b.civilTime));
    return minutes <= 1 ? { minutes, sharesDetail } : null;
  }
  // Without both times, the date alone is too weak: require a shared detail.
  return a.civilDate === b.civilDate && sharesDetail ? { minutes: Infinity, sharesDetail } : null;
}

export function isSameMovement(a: BankAlertDraft, b: BankAlertDraft): boolean {
  return matchMovement(a, b) !== null;
}

/** Fills only what `draft` lacks with what another alert of the same movement brings. */
export function fillMissing(draft: BankAlertDraft, other: BankAlertDraft): BankAlertDraft {
  const filled = { ...draft };
  if (!draft.civilTime && other.civilTime) filled.civilTime = other.civilTime;
  if (!draft.merchant?.trim() && other.merchant?.trim()) filled.merchant = other.merchant;
  if (!draft.accountHint?.suffix && other.accountHint?.suffix) filled.accountHint = other.accountHint;
  return filled;
}
