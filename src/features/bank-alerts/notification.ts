import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { getDetectedDraft, readDetectedDrafts, type DetectedDraft } from "./drafts/draftStore";
import { isDraftSettled } from "./drafts/settledDrafts";

// No React or app store here: a headless JS task publishes the notice too.

// One notice for every pending draft. Each one replaces the previous, because
// Android groups four or more and a tap on its summary arrives without our data.
const NOTICE_ID = "bank-alerts";
const CHANNEL_ID = "bank-alerts";

// The notice never carries alert data: only the opaque local draft id, or a flag.
const SINGLE_NOTICE = {
  title: "Movimiento bancario detectado",
  body: "Toca para revisar y completar el registro",
} as const;
const SEVERAL_NOTICE = {
  title: "Movimientos bancarios detectados",
  body: "Toca para revisarlos en Por revisar",
} as const;

const DRAFT_ID = /^[A-Za-z0-9]{1,64}$/;

// One at a time, each reading the drafts when its turn comes: an alert arriving
// while a save updates the notice cannot leave an outdated one published.
let chain: Promise<unknown> = Promise.resolve();
function serialized(task: () => Promise<void>): Promise<void> {
  const run = chain.then(task, task);
  chain = run.catch(() => undefined);
  return run;
}

// Throws if the drafts cannot be read, which does not mean there are none.
const pendingDrafts = async (uid: string, spaceId: string) =>
  (await readDetectedDrafts(uid, spaceId)).filter(({ id }) => !isDraftSettled(id));

async function publish(pending: DetectedDraft[], { silent }: { silent: boolean }): Promise<void> {
  // Android keeps the importance, visibility and vibration of the first creation, except
  // that an app may lower the importance later but never raise it.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Alertas bancarias",
    importance: Notifications.AndroidImportance.HIGH,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    enableVibrate: true,
  });
  await Notifications.scheduleNotificationAsync({
    identifier: NOTICE_ID,
    content: {
      ...(pending.length === 1
        ? { ...SINGLE_NOTICE, data: { bankAlertDraftId: pending[0].id } }
        : { ...SEVERAL_NOTICE, data: { bankAlertTray: true } }),
      // Without a sound or a vibration pattern expo-notifications posts it as
      // silent, whatever the channel allows.
      ...(silent ? { sound: false } : {}),
    },
    trigger: { channelId: CHANNEL_ID },
  });
}

// Announces a newly saved draft. Does nothing without notification permission
// (the draft is still listed in «Por revisar») or if that draft was settled, or
// cleared by a sign-out, before its turn came. Rejects if the drafts cannot be read.
export function notifyPendingDrafts(uid: string, spaceId: string, newest: DetectedDraft): Promise<void> {
  return serialized(async () => {
    if (Platform.OS !== "android") return;
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return;
    const pending = await pendingDrafts(uid, spaceId);
    if (!pending.some(({ id }) => id === newest.id)) return;
    await publish(pending, { silent: false });
  });
}

// Brings the notice in line with what is still pending: removes it when nothing
// is left (or there is no session) and otherwise updates it silently, but only
// if it is still showing. One the person swiped away or tapped stays gone. If the
// drafts cannot be read, the notice stays as it was.
export function syncPendingNotice(uid: string | undefined, spaceId: string | undefined): Promise<void> {
  return serialized(async () => {
    if (Platform.OS !== "android") return;
    let pending: DetectedDraft[] = [];
    if (uid && spaceId) {
      try {
        pending = await pendingDrafts(uid, spaceId);
      } catch {
        return;
      }
    }
    if (pending.length === 0) {
      await Notifications.dismissNotificationAsync(NOTICE_ID);
      return;
    }
    const presented = await Notifications.getPresentedNotificationsAsync();
    if (!presented.some(({ request }) => request.identifier === NOTICE_ID)) return;
    await publish(pending, { silent: true });
  });
}

export type BankAlertTarget = { kind: "draft"; id: string } | { kind: "tray" };

// Read from the data, not the identifier, so notices published by an earlier
// version (one per draft) still open theirs.
export function bankAlertTargetOf(notification: Notifications.Notification): BankAlertTarget | null {
  const data = notification.request.content.data;
  const id: unknown = data?.bankAlertDraftId;
  if (typeof id === "string" && DRAFT_ID.test(id)) return { kind: "draft", id };
  return data?.bankAlertTray === true ? { kind: "tray" } : null;
}

// Only a plain tap on a bank-alert notice qualifies; any other response
// (bill reminders included) returns null and is left untouched.
export function tappedBankAlert(
  response: Notifications.NotificationResponse | null | undefined,
): BankAlertTarget | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  return bankAlertTargetOf(response.notification);
}

// Returns the draft only if it exists, has not expired, was not consumed and
// belongs to the given user and Personal space.
export async function openDraftFromNotification(
  response: Notifications.NotificationResponse,
  uid: string | undefined,
  spaceId: string | undefined,
): Promise<DetectedDraft | null> {
  const target = tappedBankAlert(response);
  if (target?.kind !== "draft" || !uid || !spaceId || isDraftSettled(target.id)) return null;
  return getDetectedDraft(target.id, uid, spaceId);
}
