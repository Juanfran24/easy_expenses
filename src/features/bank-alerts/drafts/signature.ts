import type { BankAlertDraft } from "../parseBankAlert";

/**
 * Stable cross-channel fingerprint of a detected movement (SMS vs push of the
 * same event). Returns null when the draft is too weak to compare safely.
 */
export function crossChannelSignature(draft: BankAlertDraft): string | null {
  if (draft.amountMinor === undefined) return null;
  if (!draft.civilTime && !draft.merchant && !draft.accountHint?.suffix) return null;
  const merchant = (draft.merchant ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  return [
    draft.amountMinor,
    draft.civilDate,
    draft.civilTime ? draft.civilTime.slice(0, 5) : "",
    merchant,
    draft.accountHint?.suffix ?? "",
  ].join("|");
}
