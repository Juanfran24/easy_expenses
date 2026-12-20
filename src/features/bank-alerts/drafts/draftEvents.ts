import { consumeDetectedDraft } from "./draftStore";

// In-process signal shared by the tray, the notification host and any other
// view of the detected drafts. Pure module: no React, safe for headless tasks.

const listeners = new Set<() => void>();
// Drafts already saved or discarded in this process. They stay hidden even if
// the keystore write that consumes them fails, so they cannot be saved twice.
const settled = new Set<string>();

export function subscribeDetectedDrafts(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function detectedDraftsChanged(): void {
  for (const listener of [...listeners]) listener();
}

export const isDraftSettled = (id: string) => settled.has(id);

export async function settleDetectedDraft(id: string): Promise<void> {
  settled.add(id);
  detectedDraftsChanged();
  try {
    await consumeDetectedDraft(id);
  } catch {
    // Keystore unavailable: the in-memory mark keeps it hidden and the draft
    // still expires after 72 h.
  } finally {
    detectedDraftsChanged();
  }
}
