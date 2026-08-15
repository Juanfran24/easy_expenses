import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { dateKeyInTimeZone } from "../../utils";
import {
  createBillOccurrenceWithId,
  listBillOccurrences,
} from "../../data/firebase/repositories/billOccurrencesRepository";
import { buildRecurrenceOccurrenceId, computeRecurrenceOccurrenceDates } from "./recurrenceEngine";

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
// determinista (`createBillOccurrenceWithId`, plan §8.4). No hace nada si
// la obligación no tiene recurrencia o está inactiva (`active: false`) —
// una obligación desactivada no debe seguir generando ocurrencias nuevas.
export const materializeBillOccurrences = async (
  spaceId: string,
  bill: Bill,
  horizonDays: number = RECURRENCE_HORIZON_DAYS
): Promise<BillOccurrence[]> => {
  if (!bill.recurrence || !bill.active) return [];

  const existingOccurrences = await listBillOccurrences(spaceId, bill.id);
  const horizonEnd = new Date(Date.now() + horizonDays * 24 * 60 * 60 * 1000);
  const candidates = planBillOccurrenceMaterialization(bill, existingOccurrences, { horizonEnd });

  return Promise.all(
    candidates.map((candidate) =>
      createBillOccurrenceWithId(spaceId, candidate.id, {
        billId: candidate.billId,
        dueAt: candidate.dueAt,
        amountMinor: candidate.amountMinor,
      })
    )
  );
};
