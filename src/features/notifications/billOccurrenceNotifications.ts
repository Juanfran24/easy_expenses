import * as Notifications from "expo-notifications";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { updateBillOccurrence } from "../../data/firebase/repositories/billOccurrencesRepository";
import { getNotificationPermissionState } from "./notificationPermissions";
import { buildNotificationContent, planBillOccurrenceReminders } from "./billReminderContent";
import { billReminderOwner, serially } from "./billReminderOwner";

export { planBillOccurrenceReminders, type BillReminderTrigger } from "./billReminderContent";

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
  const uid = billReminderOwner();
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

  const newIds = await serially(async () => {
    // La sesión pudo cambiar durante las esperas.
    if (!uid || billReminderOwner() !== uid) return [];
    return Promise.all(
      reminders.map((reminder) =>
        Notifications.scheduleNotificationAsync({
          content: {
            ...buildNotificationContent(bill, occurrence),
            data: { personalBillSpace: spaceId, personalBillUser: uid },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.triggerAt,
          },
        })
      )
    );
  });

  if (newIds.length > 0 || existingIds.length > 0) {
    await updateBillOccurrence(spaceId, occurrence.id, { notificationIds: newIds });
  }
};
