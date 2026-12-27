import { syncPendingNotice } from "../notification";
import { consumeDetectedDraft, type DetectedDraft } from "./draftStore";
import { isDraftSettled, markDraftSettled } from "./settledDrafts";

export { isDraftSettled };

// In-process signal shared by the tray, the notification host and any other
// view of the detected drafts. No React here: safe for headless tasks.

const listeners = new Set<() => void>();

export function subscribeDetectedDrafts(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function detectedDraftsChanged(): void {
  for (const listener of [...listeners]) listener();
}

export async function settleDetectedDraft({ id, uid, spaceId }: DetectedDraft): Promise<void> {
  markDraftSettled(id);
  detectedDraftsChanged();
  try {
    await consumeDetectedDraft(id);
  } catch {
    // Keystore unavailable: the in-memory mark keeps it hidden and the draft
    // still expires after 72 h.
  } finally {
    detectedDraftsChanged();
    // Not awaited: the UI must not wait for, or fail because of, the notice.
    void syncPendingNotice(uid, spaceId).catch(() => undefined);
  }
}
