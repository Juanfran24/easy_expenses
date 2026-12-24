import { civilComponentsInTimeZone, zonedComponentsToUtc } from "../../../functions/recurrenceCalendar";
import { formatDay } from "../../utils/dateFormat";
import { formatMoney } from "../../domain/money";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";

export const BILL_REMINDER_CHANNEL_ID = "bill-reminders";

export interface BillReminderTrigger {
  offsetDays: number;
  triggerAt: Date;
}

// La hora de `dueAt` es la de cuando se creó el pago, no una que la persona haya elegido.
const REMINDER_HOUR = 10;
export const REMINDER_HOUR_TEXT = "10:00 a. m.";

export const planBillOccurrenceReminders = (
  bill: Pick<Bill, "reminderOffsetsDays" | "timezone">,
  occurrence: Pick<BillOccurrence, "dueAt">,
  now: Date = new Date(),
): BillReminderTrigger[] => {
  const { year, month, day } = civilComponentsInTimeZone(occurrence.dueAt, bill.timezone);
  return bill.reminderOffsetsDays
    .map((offsetDays) => ({
      offsetDays,
      triggerAt: zonedComponentsToUtc(
        { year, month, day: day - offsetDays, hour: REMINDER_HOUR, minute: 0, second: 0, ms: 0 }, bill.timezone,
      ),
    }))
    .filter((reminder) => reminder.triggerAt.getTime() > now.getTime());
};

export const buildNotificationContent = (
  bill: Pick<Bill, "name" | "currency" | "timezone">,
  occurrence: Pick<BillOccurrence, "dueAt" | "amountMinor">,
  offsetDays: number,
) => ({
  title: offsetDays === 0 ? `Hoy vence ${bill.name}` : `${bill.name} vence pronto`,
  body: `${formatDay(occurrence.dueAt, bill.timezone)} · ${formatMoney(occurrence.amountMinor, bill.currency)}`,
});
