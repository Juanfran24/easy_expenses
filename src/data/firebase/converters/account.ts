import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Account } from "../../../models/Account";
import { toDate, toOptionalDate } from "../../../utils";

// Valida `spaces/{spaceId}/accounts/{accountId}` (plan §9, ADR-0004).
// `openingBalanceMinor` usa el mismo invariante de saldo que ADR-0003 fija
// para cuentas (`isSafeBalanceMinor`: entero seguro, >= 0) — se expresa aquí
// como `.int().min(0)` en vez de reimportar el predicado, porque Zod ya
// necesita describir la forma completa del documento.
const accountSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["cash", "checking", "savings", "wallet"]),
  currency: z.string().min(1),
  openingBalanceMinor: z.number().int().min(0),
  includeInTotal: z.boolean(),
  sortOrder: z.number().int(),
  color: z.string().min(1).optional(),
  createdBy: z.string().min(1),
  schemaVersion: z.literal(2),
});

export const accountFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): Account => {
  const raw = snapshot.data();
  const parsed = accountSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    archivedAt: toOptionalDate(raw.archivedAt) ?? null,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
