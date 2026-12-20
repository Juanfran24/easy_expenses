import * as Notifications from "expo-notifications";
import { getDetectedDraft, type DetectedDraft } from "./drafts/draftStore";
import { isDraftSettled } from "./drafts/draftEvents";

// The notice never carries alert data: only the opaque local draft id.
export const BANK_ALERT_NOTICE = {
  title: "Movimiento bancario detectado",
  body: "Toca para revisar y completar el registro",
} as const;

const DRAFT_ID = /^[A-Za-z0-9]{1,64}$/;

// Publishes the local notice right away. Without notification permission it
// does nothing: the draft is still listed in «Por revisar». Uses the default
// Android channel, like bill reminders.
export async function notifyDetectedDraft(draft: DetectedDraft): Promise<void> {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `bank-alert-${draft.id}`,
    content: { ...BANK_ALERT_NOTICE, data: { bankAlertDraftId: draft.id } },
    trigger: null,
  });
}

// Only a plain tap on a bank-alert notice qualifies; any other response
// (bill reminders included) returns null and is left untouched.
export function bankAlertDraftIdOf(response: Notifications.NotificationResponse | null | undefined): string | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const id: unknown = response.notification.request.content.data?.bankAlertDraftId;
  return typeof id === "string" && DRAFT_ID.test(id) ? id : null;
}

// Returns the draft only if it exists, has not expired, was not consumed and
// belongs to the given user and Personal space.
export async function openDraftFromNotification(
  response: Notifications.NotificationResponse,
  uid: string | undefined,
  spaceId: string | undefined,
): Promise<DetectedDraft | null> {
  const id = bankAlertDraftIdOf(response);
  if (!id || !uid || !spaceId || isDraftSettled(id)) return null;
  return getDetectedDraft(id, uid, spaceId);
}
