import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { Bill, RecurrenceRule } from "../../../models/Bill";
import { toDate, toOptionalDate } from "../../../utils";

// Valida `spaces/{spaceId}/bills/{billId}` (plan §9, §8.3). `recurrence` se
// valida aparte (`recurrenceRuleShapeSchema`): es un mapa anidado con sus
// propias fechas (`startsAt`/`endsAt`), que Zod no convierte de
// Timestamp→Date — mismo criterio que el resto del documento, donde las
// fechas se convierten a mano después del parse, no dentro del schema.
const billSchema = z.object({
  name: z.string().min(1),
  defaultAmountMinor: z.number().int().positive(),
  currency: z.string().min(1),
  categoryId: z.string().min(1),
  defaultAccountId: z.string().min(1).optional().nullable(),
  reminderOffsetsDays: z.array(z.number().int().min(0)),
  timezone: z.string().min(1),
  active: z.boolean(),
  householdRevision: z.number().int().positive().optional(),
  note: z.string().min(1).optional(),
  legacyId: z.string().min(1).optional(),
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

const parseRecurrence = (raw: unknown): RecurrenceRule | null => {
  if (raw === null || raw === undefined) return null;
  const rawRecurrence = raw as { startsAt: Timestamp | Date; endsAt?: Timestamp | Date | null };
  const shape = recurrenceRuleShapeSchema.parse(rawRecurrence);
  return {
    ...shape,
    startsAt: toDate(rawRecurrence.startsAt),
    endsAt: toOptionalDate(rawRecurrence.endsAt) ?? null,
  };
};

export const billFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): Bill => {
  const raw = snapshot.data();
  const parsed = billSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    defaultAccountId: parsed.defaultAccountId ?? null,
    recurrence: parseRecurrence(raw.recurrence),
    migratedAt: toOptionalDate(raw.migratedAt) ?? undefined,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
