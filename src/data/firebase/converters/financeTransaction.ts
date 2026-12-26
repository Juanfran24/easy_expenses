import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { FinanceTransaction } from "../../../models/FinanceTransaction";
import { toDate, toOptionalDate } from "../../../utils";

// Valida `spaces/{spaceId}/transactions/{transactionId}` (plan §9, ADR-0009).
// `legacyId`/`migratedAt`/`paymentMethod` son la extensión aditiva de
// ADR-0009 (S-05.3), ausentes en cualquier transacción creada directamente
// en v2 (S-05.4 en adelante).
const financeTransactionSchema = z.object({
  type: z.enum(["income", "expense", "transfer"]),
  status: z.enum(["pending", "posted", "void"]),
  amountMinor: z.number().int().positive(),
  currency: z.string().min(1),
  accountId: z.string().min(1).optional(),
  sourceAccountId: z.string().min(1).optional(),
  destinationAccountId: z.string().min(1).optional(),
  categoryId: z.string().min(1).optional(),
  payee: z.string().min(1).optional(),
  note: z.string().min(1).optional(),
  costNature: z.enum(["fixed", "variable"]).optional(),
  billOccurrenceId: z.string().min(1).optional(),
  recurringOccurrenceId: z.string().min(1).optional(),
  paidByMemberId: z.string().min(1).optional(),
  legacyId: z.string().min(1).optional(),
  paymentMethod: z.enum(["cash", "electronic"]).optional(),
  createdBy: z.string().min(1),
  updatedBy: z.string().min(1),
  schemaVersion: z.literal(2),
});

export const financeTransactionFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): FinanceTransaction => {
  // Sin esto, `updatedAt` llega null mientras el servidor no confirma la escritura.
  const raw = snapshot.data({ serverTimestamps: "estimate" });
  const parsed = financeTransactionSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    occurredAt: toDate(raw.occurredAt),
    migratedAt: toOptionalDate(raw.migratedAt) ?? undefined,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
