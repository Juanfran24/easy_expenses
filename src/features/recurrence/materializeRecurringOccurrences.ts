import { RecurringRule } from "../../models/RecurringRule";
import { RecurringOccurrence } from "../../models/RecurringOccurrence";
import { dateKeyInTimeZone } from "../../utils";
import {
  createRecurringOccurrenceWithId,
  listRecurringOccurrences,
} from "../../data/firebase/repositories/recurringOccurrencesRepository";
import { buildRecurrenceOccurrenceId, computeRecurrenceOccurrenceDates } from "./recurrenceEngine";

// Mismo horizonte que materializeBillOccurrences.ts — plan §8.4, una sola
// regla para los dos consumidores del motor de recurrencia.
export const RECURRENCE_HORIZON_DAYS = 90;

export interface RecurringOccurrenceCandidate {
  id: string;
  ruleId: string;
  occurredAt: Date;
  amountMinor: number;
}

// Mismo criterio que planBillOccurrenceMaterialization (materializeBillOccurrences.ts):
// función pura, recalcula la serie completa desde `rule.recurrence.startsAt`
// vigente en cada llamada y solo agrega las fechas sin ocurrencia existente
// (comparadas por día calendario en la zona del espacio) — nunca modifica
// ni borra una `RecurringOccurrence` ya materializada.
export const planRecurringOccurrenceMaterialization = (
  rule: Pick<RecurringRule, "id" | "recurrence" | "timezone" | "amountMinor">,
  existingOccurrences: Pick<RecurringOccurrence, "occurredAt">[],
  params: { horizonEnd: Date }
): RecurringOccurrenceCandidate[] => {
  const dates = computeRecurrenceOccurrenceDates(rule.recurrence, {
    timezone: rule.timezone,
    horizonEnd: params.horizonEnd,
  });

  const existingDayKeys = new Set(
    existingOccurrences.map((occurrence) => dateKeyInTimeZone(occurrence.occurredAt, rule.timezone))
  );

  return dates
    .filter((date) => !existingDayKeys.has(dateKeyInTimeZone(date, rule.timezone)))
    .map((date) => ({
      id: buildRecurrenceOccurrenceId(rule.id, date, rule.timezone),
      ruleId: rule.id,
      occurredAt: date,
      amountMinor: rule.amountMinor,
    }));
};

// Orquesta el plan puro contra Firestore, mismo patrón que
// materializeBillOccurrences. No hace nada si la regla está inactiva.
export const materializeRecurringOccurrences = async (
  spaceId: string,
  rule: RecurringRule,
  horizonDays: number = RECURRENCE_HORIZON_DAYS
): Promise<RecurringOccurrence[]> => {
  if (!rule.active) return [];

  const existingOccurrences = await listRecurringOccurrences(spaceId, rule.id);
  const horizonEnd = new Date(Date.now() + horizonDays * 24 * 60 * 60 * 1000);
  const candidates = planRecurringOccurrenceMaterialization(rule, existingOccurrences, { horizonEnd });

  return Promise.all(
    candidates.map((candidate) =>
      createRecurringOccurrenceWithId(spaceId, candidate.id, {
        ruleId: candidate.ruleId,
        occurredAt: candidate.occurredAt,
        amountMinor: candidate.amountMinor,
      })
    )
  );
};
