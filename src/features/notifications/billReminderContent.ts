import { formatDay } from "../../utils/dateFormat";
import { formatMoney } from "../../domain/money";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";

export const BILL_REMINDER_CHANNEL_ID = "bill-reminders";

export interface BillReminderTrigger {
  offsetDays: number;
  triggerAt: Date;
}

export const planBillOccurrenceReminders = (
  bill: Pick<Bill, "reminderOffsetsDays">,
  occurrence: Pick<BillOccurrence, "dueAt">,
  now: Date = new Date(),
): BillReminderTrigger[] =>
  bill.reminderOffsetsDays
    .map((offsetDays) => ({
      offsetDays,
      triggerAt: new Date(occurrence.dueAt.getTime() - offsetDays * 24 * 60 * 60 * 1000),
    }))
    .filter((reminder) => reminder.triggerAt.getTime() > now.getTime());

export const buildNotificationContent = (
  bill: Pick<Bill, "name" | "currency" | "timezone">,
  occurrence: Pick<BillOccurrence, "dueAt" | "amountMinor">,
  offsetDays: number,
) => ({
  title: offsetDays === 0 ? `Hoy vence ${bill.name}` : `${bill.name} vence pronto`,
  body: `${formatDay(occurrence.dueAt, bill.timezone)} · ${formatMoney(occurrence.amountMinor, bill.currency)}`,
});
