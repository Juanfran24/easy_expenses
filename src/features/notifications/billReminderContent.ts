import { formatMoney } from "../../domain/money";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";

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
) => ({
  title: `⚠︎ Vencimiento: ${bill.name}`,
  body: `${new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeZone: bill.timezone,
  }).format(occurrence.dueAt)} · ${formatMoney(occurrence.amountMinor, bill.currency)}`,
});
