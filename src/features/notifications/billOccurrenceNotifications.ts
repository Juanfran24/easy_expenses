import * as Notifications from "expo-notifications";
import { formatMoney } from "../../domain/money";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { updateBillOccurrence } from "../../data/firebase/repositories/billOccurrencesRepository";
import { getNotificationPermissionState } from "./notificationPermissions";

export interface BillReminderTrigger {
  offsetDays: number;
  triggerAt: Date;
}

// Puro: qué recordatorios de `bill.reminderOffsetsDays` todavía caen en el
// futuro para `occurrence.dueAt` — expo-notifications no puede programar de
// forma útil un disparador en el pasado, así que esos offsets simplemente
// no generan ninguna alerta (nunca lanza, nunca bloquea).
export const planBillOccurrenceReminders = (
  bill: Pick<Bill, "reminderOffsetsDays">,
  occurrence: Pick<BillOccurrence, "dueAt">,
  now: Date = new Date()
): BillReminderTrigger[] =>
  bill.reminderOffsetsDays
    .map((offsetDays) => ({
      offsetDays,
      triggerAt: new Date(occurrence.dueAt.getTime() - offsetDays * 24 * 60 * 60 * 1000),
    }))
    .filter((reminder) => reminder.triggerAt.getTime() > now.getTime());

const buildNotificationContent = (
  bill: Pick<Bill, "name" | "currency" | "timezone">,
  occurrence: Pick<BillOccurrence, "dueAt" | "amountMinor">
) => ({
  title: bill.name,
  body: `Vence el ${new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeZone: bill.timezone,
  }).format(occurrence.dueAt)} — ${formatMoney(occurrence.amountMinor, bill.currency)}`,
});

// Orquesta, por ocurrencia: cancela TODO lo ya programado (`notificationIds`
// actuales) y, si sigue "scheduled", vuelve a programar desde cero según el
// estado VIGENTE de `bill.reminderOffsetsDays`/`occurrence.dueAt` — idempotente
// por construcción (cierre de S-07.4: "cambiar el vencimiento cancela la
// alerta anterior y crea la nueva" / "no hay notificaciones duplicadas tras
// varias aperturas"). Si el permiso no está `"granted"`, cancela igual (barato,
// siempre seguro) pero nunca intenta programar una nueva — nunca lanza por
// falta de permiso, mismo criterio defensivo que materializeSpaceRecurrences
// (S-07.1).
export const reconcileBillOccurrenceNotifications = async (
  spaceId: string,
  bill: Bill,
  occurrence: BillOccurrence
): Promise<void> => {
  const existingIds = occurrence.notificationIds ?? [];
  await Promise.all(
    existingIds.map((id) =>
      Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)
    )
  );

  if (occurrence.status !== "scheduled") {
    if (existingIds.length > 0) {
      await updateBillOccurrence(spaceId, occurrence.id, { notificationIds: [] });
    }
    return;
  }

  const permission = await getNotificationPermissionState();
  const reminders =
    permission.status === "granted" ? planBillOccurrenceReminders(bill, occurrence) : [];

  const newIds = await Promise.all(
    reminders.map((reminder) =>
      Notifications.scheduleNotificationAsync({
        content: buildNotificationContent(bill, occurrence),
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.triggerAt,
        },
      })
    )
  );

  if (newIds.length > 0 || existingIds.length > 0) {
    await updateBillOccurrence(spaceId, occurrence.id, { notificationIds: newIds });
  }
};
