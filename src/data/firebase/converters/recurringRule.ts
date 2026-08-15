import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { RecurringRule } from "../../../models/RecurringRule";
import { RecurrenceRule } from "../../../models/Bill";
import { toDate } from "../../../utils";

// Valida `spaces/{spaceId}/recurringRules/{ruleId}` (plan §9/§8.4/§10).
// Mismo patrón que converters/bill.ts: `recurrence` se valida aparte
// (`recurrenceRuleShapeSchema`, forma idéntica a la de Bill — misma regla,
// documento distinto) porque es un mapa anidado con sus propias fechas que
// Zod no convierte de Timestamp→Date.
const recurringRuleSchema = z.object({
  type: z.enum(["income", "expense"]),
  amountMinor: z.number().int().positive(),
  currency: z.string().min(1),
  categoryId: z.string().min(1),
  accountId: z.string().min(1),
  payee: z.string().min(1).optional(),
  note: z.string().min(1).optional(),
  timezone: z.string().min(1),
  active: z.boolean(),
  createdBy: z.string().min(1),
  schemaVersion: z.literal(2),
});

const recurrenceRuleShapeSchema = z.object({
  frequency: z.enum(["weekly", "monthly", "yearly"]),
  interval: z.number().int().positive(),
  weekday: z.number().int().min(0).max(6).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  count: z.number().int().positive().optional().nullable(),
});

const parseRecurrence = (raw: unknown): RecurrenceRule => {
  const rawRecurrence = raw as { startsAt: Timestamp | Date; endsAt?: Timestamp | Date | null };
  const shape = recurrenceRuleShapeSchema.parse(rawRecurrence);
  return {
    ...shape,
    startsAt: toDate(rawRecurrence.startsAt),
    endsAt: rawRecurrence.endsAt == null ? null : toDate(rawRecurrence.endsAt),
  };
};

export const recurringRuleFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): RecurringRule => {
  const raw = snapshot.data();
  const parsed = recurringRuleSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    recurrence: parseRecurrence(raw.recurrence),
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
