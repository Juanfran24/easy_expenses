import { Bill, RecurrenceRule } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { dateKeyInTimeZone } from "../../utils";
import {
  createMissingBillOccurrences,
  listBillOccurrences,
  updateBillOccurrence,
} from "../../data/firebase/repositories/billOccurrencesRepository";
import {
  buildRecurrenceOccurrenceId,
  computeRecurrenceOccurrenceDates,
  RecurrenceEditScope,
} from "./recurrenceEngine";

// Plan §8.4: "materialización de un horizonte de 90 días al crear/editar y
// al abrir la app."
export const RECURRENCE_HORIZON_DAYS = 90;

export interface BillOccurrenceCandidate {
  id: string;
  billId: string;
  dueAt: Date;
  amountMinor: number;
}

// Función pura: decide qué `BillOccurrence` faltan para `bill` dentro del
// horizonte, sin tocar Firestore. Cierra el pendiente de S-06.1 ("recurrence
// no tiene ningún generador de ocurrencias todavía") y resuelve la decisión
// que S-06.4 dejó explícitamente para esta sesión ("¿editar la recurrencia
// de una obligación existente debe conservar el startsAt original?"): NO —
// cada materialización recalcula la serie completa desde el `startsAt`
// VIGENTE de `bill.recurrence` (computeRecurrenceOccurrenceDates es puro,
// sin memoria de ejecuciones previas) y solo agrega las fechas que todavía
// no tienen una ocurrencia (comparando por día calendario en la zona del
// espacio, no por id) — nunca modifica ni borra una ocurrencia ya
// materializada. Así, cambiar la recurrencia de una obligación con
// ocurrencias futuras ya creadas puede dejarlas con una fecha que la nueva
// regla ya no generaría (huérfanas, no se limpian solas); resolver ese
// huérfano es ciclo de vida de la regla (plan: "al editar, preguntar si
// cambia solo futuras ocurrencias" — S-07.2), no de esta función.
export const planBillOccurrenceMaterialization = (
  bill: Pick<Bill, "id" | "recurrence" | "timezone" | "defaultAmountMinor">,
  existingOccurrences: Pick<BillOccurrence, "dueAt">[],
  params: { horizonEnd: Date }
): BillOccurrenceCandidate[] => {
  if (!bill.recurrence) return [];

  const dates = computeRecurrenceOccurrenceDates(bill.recurrence, {
    timezone: bill.timezone,
    horizonEnd: params.horizonEnd,
  });

  const existingDayKeys = new Set(
    existingOccurrences.map((occurrence) => dateKeyInTimeZone(occurrence.dueAt, bill.timezone))
  );

  return dates
    .filter((date) => !existingDayKeys.has(dateKeyInTimeZone(date, bill.timezone)))
    .map((date) => ({
      id: buildRecurrenceOccurrenceId(bill.id, date, bill.timezone),
      billId: bill.id,
      dueAt: date,
      amountMinor: bill.defaultAmountMinor,
    }));
};

// Orquesta el plan puro contra Firestore: lee las ocurrencias ya
// persistidas de `bill`, calcula las que faltan y las crea con id
// determinista (`createMissingBillOccurrences`, plan §8.4). No hace nada si
// la obligación no tiene recurrencia o está inactiva (`active: false`) —
// una obligación desactivada no debe seguir generando ocurrencias nuevas.
// El plan se repite con la obligación vigente: `bill` puede tener una regla
// que otra pantalla u otro teléfono acaba de quitar o cambiar.
export const materializeBillOccurrences = async (
  spaceId: string,
  bill: Bill,
  horizonDays: number = RECURRENCE_HORIZON_DAYS
): Promise<BillOccurrence[]> => {
  if (!bill.recurrence || !bill.active) return [];

  const existingOccurrences = await listBillOccurrences(spaceId, bill.id);
  const horizonEnd = new Date(Date.now() + horizonDays * 24 * 60 * 60 * 1000);
  const plan = (current: Bill) =>
    planBillOccurrenceMaterialization(current, existingOccurrences, { horizonEnd });

  // Lo habitual al abrir la app es que no falte nada: así no cuesta más lecturas.
  if (plan(bill).length === 0) return [];
  return createMissingBillOccurrences(spaceId, bill.id, plan);
};

export interface BillOccurrenceForReconciliation {
  id: string;
  dueAt: Date;
}

// Decide qué ocurrencias programadas ya no pertenecen a la nueva serie.
// `onlyFuture` conserva literalmente la próxima ocurrencia restante y
// reconcilia desde la siguiente; `alsoNext` incluye también esa primera.
export const planBillOccurrenceReconciliation = (
  bill: Pick<Bill, "timezone">,
  newRecurrence: RecurrenceRule,
  scheduledOccurrences: BillOccurrenceForReconciliation[],
  params: { horizonEnd: Date; scope: RecurrenceEditScope }
): BillOccurrenceForReconciliation[] => {
  const newDates = computeRecurrenceOccurrenceDates(newRecurrence, {
    timezone: bill.timezone,
    horizonEnd: params.horizonEnd,
  });
  const newDateKeys = new Set(newDates.map((date) => dateKeyInTimeZone(date, bill.timezone)));

  const sorted = [...scheduledOccurrences].sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const candidates = params.scope === "alsoNext" ? sorted : sorted.slice(1);

  return candidates.filter(
    (occurrence) => !newDateKeys.has(dateKeyInTimeZone(occurrence.dueAt, bill.timezone))
  );
};

// Orquesta la reconciliación sin rematerializar: el caller mantiene el
// control de cuándo rellenar los huecos después de marcar como `skipped`
// las ocurrencias obsoletas. La ocurrencia editada directamente por el
// caller se excluye siempre, antes de aplicar el alcance elegido.
export const reconcileBillOccurrencesOnEdit = async (
  spaceId: string,
  bill: Pick<Bill, "id" | "timezone">,
  params: {
    newRecurrence: RecurrenceRule;
    scope: RecurrenceEditScope;
    excludeOccurrenceId?: string;
    horizonDays?: number;
  }
): Promise<void> => {
  const existing = await listBillOccurrences(spaceId, bill.id);
  const scheduled = existing.filter(
    (occurrence) =>
      occurrence.status === "scheduled" && occurrence.id !== params.excludeOccurrenceId
  );
  const horizonEnd = new Date(
    Date.now() + (params.horizonDays ?? RECURRENCE_HORIZON_DAYS) * 24 * 60 * 60 * 1000
  );
  const stale = planBillOccurrenceReconciliation(bill, params.newRecurrence, scheduled, {
    horizonEnd,
    scope: params.scope,
  });
  await Promise.all(
    stale.map((occurrence) =>
      updateBillOccurrence(spaceId, occurrence.id, { status: "skipped" })
    )
  );
};
