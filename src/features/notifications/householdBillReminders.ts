import * as Notifications from "expo-notifications";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { serially } from "./billReminderOwner";
import { syncBillReminders } from "./syncBillReminders";

export function reconcileHouseholdBillReminders(
  uid: string,
  spaceId: string,
  bills: Bill[],
  occurrences: BillOccurrence[],
  isCurrent: () => boolean,
) {
  return serially(() => syncBillReminders({
    bills, occurrences, isCurrent,
    dataFor: (key) => ({ householdBillSpace: spaceId, householdBillUser: uid, householdBillKey: key }),
    keyOf: ({ content: { data } }) => {
      if (data?.householdBillSpace !== spaceId || data.householdBillUser !== uid) return undefined;
      return typeof data.householdBillKey === "string" ? data.householdBillKey : null;
    },
  }));
}

export function clearHouseholdBillReminders({ uid, spaceId }: { uid: string; spaceId: string }) {
  return serially(async () => {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of existing) {
      const data = request.content.data;
      if (data?.householdBillSpace !== spaceId || data.householdBillUser !== uid) continue;
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  });
}
