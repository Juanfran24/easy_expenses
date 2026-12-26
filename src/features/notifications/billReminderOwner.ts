import * as Notifications from "expo-notifications";

// Persona con sesión en este teléfono: sin ella no se programa ningún recordatorio.
let owner: string | undefined;
export const billReminderOwner = () => owner;

// Programar y cancelar van en fila: así, al cambiar la sesión, lo que se estaba
// programando se cancela o ya no llega a programarse.
let queue: Promise<unknown> = Promise.resolve();
export function serially<T>(work: () => Promise<T>): Promise<T> {
  const pending = queue.catch(() => undefined).then(work);
  queue = pending;
  return pending;
}

// Fija de quién son los recordatorios de este teléfono y cancela los demás; sin
// sesión, todos. Los que programaron versiones anteriores no dicen de quién son:
// se decide al conocer `personalSpaceId`, para no quitárselos a su dueño en un
// arranque sin conexión. Lo único que la app programa a futuro son recordatorios.
export function setBillReminderOwner(uid: string | undefined, personalSpaceId?: string) {
  owner = uid;
  return serially(async () => {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const foreign = scheduled.filter(({ content: { data } }) => {
      if (uid === undefined) return true;
      const scheduledBy = data?.householdBillUser ?? data?.personalBillUser;
      if (scheduledBy !== undefined) return scheduledBy !== uid;
      return personalSpaceId !== undefined && data?.personalBillSpace !== personalSpaceId;
    });
    await Promise.all(foreign.map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
  });
}
