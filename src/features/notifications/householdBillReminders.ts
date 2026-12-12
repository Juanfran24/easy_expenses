import * as Notifications from "expo-notifications";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { buildNotificationContent, planBillOccurrenceReminders } from "./billReminderContent";
import { getNotificationPermissionState } from "./notificationPermissions";

let queue: Promise<void> = Promise.resolve();

function serially(work: () => Promise<void>) {
  const pending = queue.catch(() => undefined).then(work);
  queue = pending;
  return pending;
}

export function reconcileHouseholdBillReminders(
  uid: string,
  spaceId: string,
  bills: Bill[],
  occurrences: BillOccurrence[],
  isCurrent: () => boolean,
) {
  return serially(async () => {
    if (!isCurrent()) return;
    const permission = await getNotificationPermissionState();
    const byId = new Map(bills.map((bill) => [bill.id, bill]));
    const desired = new Map<string, Notifications.NotificationRequestInput>();
    if (permission.status === "granted") {
      for (const occurrence of occurrences) {
        const bill = byId.get(occurrence.billId);
        if (!bill?.active || occurrence.status !== "scheduled") continue;
        const content = buildNotificationContent(bill, occurrence);
        for (const { triggerAt } of planBillOccurrenceReminders(bill, occurrence)) {
          const key = JSON.stringify([occurrence.id, triggerAt.toISOString(), content.title, content.body]);
          desired.set(key, {
            content: { ...content, data: { householdBillSpace: spaceId, householdBillUser: uid, householdBillKey: key } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerAt },
          });
        }
      }
    }
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of existing) {
      if (!isCurrent()) return;
      const data = request.content.data;
      if (data?.householdBillSpace !== spaceId || data.householdBillUser !== uid) continue;
      if (typeof data.householdBillKey !== "string" || !desired.delete(data.householdBillKey)) {
        await Notifications.cancelScheduledNotificationAsync(request.identifier);
      }
    }
    for (const request of desired.values()) {
      if (!isCurrent()) return;
      await Notifications.scheduleNotificationAsync(request);
    }
  });
}

export function clearHouseholdBillReminders(filter: { exceptUid: string | undefined } | { uid: string; spaceId: string }) {
  return serially(async () => {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of existing) {
      const data = request.content.data;
      if (typeof data?.householdBillSpace !== "string") continue;
      const shouldClear = "exceptUid" in filter
        ? filter.exceptUid !== data.householdBillUser
        : filter.spaceId === data.householdBillSpace && filter.uid === data.householdBillUser;
      if (shouldClear) await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  });
}
