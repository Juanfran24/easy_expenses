import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { RecurringOccurrence } from "../../../models/RecurringOccurrence";
import { toDate, toOptionalDate } from "../../../utils";

// Valida `spaces/{spaceId}/recurringOccurrences/{occurrenceId}` (plan
// §9/§8.4/§10). Mismo patrón que converters/billOccurrence.ts — "status"
// solo admite los tres estados persistidos.
const recurringOccurrenceSchema = z.object({
  ruleId: z.string().min(1),
  amountMinor: z.number().int().positive(),
  status: z.enum(["pending", "confirmed", "skipped"]),
  linkedTransactionId: z.string().min(1).optional().nullable(),
  schemaVersion: z.literal(2),
});

export const recurringOccurrenceFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): RecurringOccurrence => {
  const raw = snapshot.data();
  const parsed = recurringOccurrenceSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    linkedTransactionId: parsed.linkedTransactionId ?? null,
    occurredAt: toDate(raw.occurredAt),
    confirmedAt: toOptionalDate(raw.confirmedAt) ?? null,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
