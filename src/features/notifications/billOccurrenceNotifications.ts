import * as Notifications from "expo-notifications";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { billReminderOwner, serially } from "./billReminderOwner";
import { syncBillReminders } from "./syncBillReminders";

export { planBillOccurrenceReminders, type BillReminderTrigger } from "./billReminderContent";

// Solo Personal; los espacios compartidos usan householdBillReminders.ts.
type OccurrenceReference = Pick<BillOccurrence, "id" | "notificationIds">;

// Cuotas cuyos avisos cambian mientras se lee la lista completa: lo leído ya es viejo para ellas.
const pendingLists = new Set<Set<string>>();
const markChanged = (occurrences: OccurrenceReference[]) =>
  pendingLists.forEach((changed) => occurrences.forEach(({ id }) => changed.add(id)));

// Versiones anteriores no guardaban la cuota en el aviso, sino el identificador en la cuota
// (`notificationIds`, que ya no se escribe). Solo reconoce los que programó este teléfono.
const belongsTo = (
  { identifier, content: { data } }: Notifications.NotificationRequest,
  spaceId: string,
  occurrences: OccurrenceReference[],
) =>
  data?.personalBillSpace === spaceId && typeof data.personalBillOccurrence === "string"
    ? occurrences.some(({ id }) => id === data.personalBillOccurrence)
    : occurrences.some(({ notificationIds }) => notificationIds?.includes(identifier));

const keyOf = ({ content: { data } }: Notifications.NotificationRequest) =>
  typeof data?.personalBillKey === "string" ? data.personalBillKey : null;

const sync = (
  spaceId: string,
  bills: Bill[],
  occurrences: BillOccurrence[],
  isOwn: (request: Notifications.NotificationRequest) => boolean,
) => {
  const uid = billReminderOwner();
  return serially(() => syncBillReminders({
    bills, occurrences,
    // Al cambiar la sesión, `setBillReminderOwner` cancela los de la anterior.
    isCurrent: () => !!uid && billReminderOwner() === uid,
    dataFor: (key, { id }) => ({
      personalBillSpace: spaceId, personalBillUser: uid, personalBillOccurrence: id, personalBillKey: key,
    }),
    keyOf: (request) => isOwn(request) ? keyOf(request) : undefined,
  }));
};

/** Deja en este teléfono los avisos que corresponden a una cuota recién creada o cambiada. */
export const reconcileBillOccurrenceNotifications = async (
  spaceId: string,
  bill: Bill,
  occurrence: BillOccurrence
): Promise<void> => {
  markChanged([occurrence]);
  await sync(spaceId, [bill], [occurrence], (request) => belongsTo(request, spaceId, [occurrence]));
};

/** Cancela los avisos de cuotas que ya no se van a pagar. */
export const cancelBillOccurrenceNotifications = async (
  spaceId: string,
  occurrences: OccurrenceReference[]
): Promise<void> => {
  markChanged(occurrences);
  await sync(spaceId, [], [], (request) => belongsTo(request, spaceId, occurrences));
};

/**
 * Pone al día todos los avisos del espacio con lo que devuelva `read`. Cancela también los que no dicen de qué
 * cuota son: los programó una versión anterior y otro teléfono pudo pisar su identificador.
 */
export const reconcileAllBillNotifications = async (
  spaceId: string,
  read: () => Promise<[Bill[], BillOccurrence[]]>
): Promise<void> => {
  const uid = billReminderOwner();
  const changed = new Set<string>();
  pendingLists.add(changed);
  const [bills, occurrences] = await read().finally(() => pendingLists.delete(changed));
  // La sesión pudo cambiar durante la lectura.
  if (billReminderOwner() !== uid) return;
  await sync(spaceId, bills, occurrences.filter(({ id }) => !changed.has(id)), ({ content: { data } }) =>
    data?.personalBillSpace === spaceId && !changed.has(data.personalBillOccurrence as string));
};
