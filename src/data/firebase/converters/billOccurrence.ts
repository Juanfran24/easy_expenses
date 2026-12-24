import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { BillOccurrence } from "../../../models/BillOccurrence";
import { toDate, toOptionalDate } from "../../../utils";

// Valida `spaces/{spaceId}/billOccurrences/{occurrenceId}` (plan §9, §8.3).
// `status` solo admite los tres estados persistidos — "due"/"overdue" son
// derivados y nunca llegan a Firestore (features/bills/billInvariants.ts).
const billOccurrenceSchema = z.object({
  billId: z.string().min(1),
  amountMinor: z.number().int().positive(),
  status: z.enum(["scheduled", "paid", "skipped"]),
  paidFromAccountId: z.string().min(1).optional().nullable(),
  linkedTransactionId: z.string().min(1).optional().nullable(),
  notificationIds: z.array(z.string().min(1)).optional(),
  legacyId: z.string().min(1).optional(),
  schemaVersion: z.literal(2),
});

export const billOccurrenceFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): BillOccurrence => {
  const raw = snapshot.data();
  const parsed = billOccurrenceSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    paidFromAccountId: parsed.paidFromAccountId ?? null,
    linkedTransactionId: parsed.linkedTransactionId ?? null,
    dueAt: toDate(raw.dueAt),
    cycleDueAt: toOptionalDate(raw.cycleDueAt) ?? undefined,
    paidAt: toOptionalDate(raw.paidAt) ?? null,
    migratedAt: toOptionalDate(raw.migratedAt) ?? undefined,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
