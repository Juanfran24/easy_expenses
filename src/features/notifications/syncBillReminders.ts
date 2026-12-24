import * as Notifications from "expo-notifications";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { BILL_REMINDER_CHANNEL_ID, buildNotificationContent, planBillOccurrenceReminders } from "./billReminderContent";
import { getNotificationPermissionState } from "./notificationPermissions";

/**
 * Leaves on this phone only the reminders that these payments need.
 * The identifiers belong to each phone, so what is already scheduled is read from the phone, never from Firestore.
 */
export async function syncBillReminders({ bills, occurrences, dataFor, keyOf, isCurrent }: {
  bills: Bill[];
  occurrences: BillOccurrence[];
  /** Data that later identifies the reminder; it must include `key`. */
  dataFor: (key: string, occurrence: BillOccurrence) => Record<string, unknown>;
  /** The key stored in a reminder, `null` if it is ours without one, or `undefined` to leave it alone. */
  keyOf: (request: Notifications.NotificationRequest) => string | null | undefined;
  isCurrent: () => boolean;
}) {
  if (!isCurrent()) return;
  const permission = await getNotificationPermissionState();
  const byId = new Map(bills.map((bill) => [bill.id, bill]));
  const desired = new Map<string, Notifications.NotificationRequestInput>();
  if (permission.status === "granted") {
    for (const occurrence of occurrences) {
      const bill = byId.get(occurrence.billId);
      if (!bill?.active || occurrence.status !== "scheduled") continue;
      for (const { offsetDays, triggerAt } of planBillOccurrenceReminders(bill, occurrence)) {
        const content = buildNotificationContent(bill, occurrence, offsetDays);
        const key = JSON.stringify([occurrence.id, triggerAt.toISOString(), content.title, content.body]);
        desired.set(key, {
          content: { ...content, data: dataFor(key, occurrence) },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerAt, channelId: BILL_REMINDER_CHANNEL_ID },
        });
      }
    }
  }

  // One failure must not leave the other payments without their change.
  const failures: unknown[] = [];
  const attempt = (work: Promise<unknown>) => work.catch((error: unknown) => { failures.push(error); });
  for (const request of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!isCurrent()) return;
    const key = keyOf(request);
    if (key === undefined || (key !== null && desired.delete(key))) continue;
    await attempt(Notifications.cancelScheduledNotificationAsync(request.identifier));
  }
  for (const request of desired.values()) {
    if (!isCurrent()) return;
    await attempt(Notifications.scheduleNotificationAsync(request));
  }
  if (failures.length > 0) throw failures[0];
}
