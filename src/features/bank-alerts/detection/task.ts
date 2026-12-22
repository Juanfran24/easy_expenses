import { civilComponentsInTimeZone } from "../../../../functions/recurrenceCalendar";
import type { BankAlertEvent } from "../../../../modules/bank-alerts";
import { detectedDraftsChanged } from "../drafts/draftEvents";
import { clearDetectedDrafts, deleteDetectedDraft, saveDetectedDraft } from "../drafts/draftStore";
import { notifyPendingDrafts } from "../notification";
import { readBankAlertDraft } from "../parseBankAlert";
import { readDetection, stopUnconsentedChannels } from "./settings";

const twoDigits = (value: number) => String(value).padStart(2, "0");

function civilDateTime(instant: number, timezone: string) {
  const { year, month, day, hour, minute } = civilComponentsInTimeZone(new Date(instant), timezone);
  return {
    civilDate: `${year}-${twoDigits(month + 1)}-${twoDigits(day)}`,
    civilTime: `${twoDigits(hour)}:${twoDigits(minute)}`,
  };
}

async function detect(event: BankAlertEvent): Promise<void> {
  const detection = await readDetection();
  if (!detection?.channels[event.channel]) {
    // Second barrier: the native side should not have captured this.
    await stopUnconsentedChannels();
    return;
  }
  const { uid, spaceId, timezone } = detection;

  // Nothing is awaited between reading the session and queueing the save.
  const draft = readBankAlertDraft(event.text, civilDateTime(event.receivedAt, timezone));
  if (!draft) return;
  const { receptionKey, sourceKey } = event;
  const saved = await saveDetectedDraft({ uid, spaceId, draft, receptionKey, sourceKey });

  try {
    const current = await readDetection();
    if (current?.uid !== uid) {
      // A sign-out cleanup that ran before the queued save did not see this draft.
      await clearDetectedDrafts({ exceptUid: current?.uid });
      return;
    }
    if (!current.channels[event.channel]) {
      // The channel was turned off meanwhile; earlier drafts are kept.
      if (saved) await deleteDetectedDraft(saved.id);
      return;
    }
  } finally {
    // Even without a new draft, the alert may have completed an existing one.
    detectedDraftsChanged();
  }
  if (saved) await notifyPendingDrafts(uid, spaceId, saved);
}

/**
 * Headless task: runs with the app open or closed, never uses the network.
 * React Native prints the reason of a rejected task, so no error leaves here,
 * and none is logged: it could carry part of the alert.
 */
export async function handleBankAlert(event: BankAlertEvent): Promise<void> {
  try {
    await detect(event);
  } catch {
    // Before the save the alert is lost, and the movement can be added by hand.
    // After it, for example if only the notice fails, the draft is in the tray.
  }
}
