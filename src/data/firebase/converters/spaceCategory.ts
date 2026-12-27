import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { SpaceCategory } from "../../../models/SpaceCategory";
import { toDate, toOptionalDate } from "../../../utils";

// Valida `spaces/{spaceId}/categories/{categoryId}` (ADR-0008). `type` usa
// "income"/"expense" (no "Ingreso"/"Gasto" como el converter homónimo v1 en
// converters/category.ts) — mismo literal que FinanceTransaction.type.
const spaceCategorySchema = z.object({
  name: z.string().min(1),
  type: z.enum(["income", "expense"]),
  icon: z.string().min(1),
  color: z.string().min(1),
  legacyId: z.string().min(1).optional(),
  createdBy: z.string().min(1),
  schemaVersion: z.literal(2),
});

export const spaceCategoryFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): SpaceCategory => {
  const raw = snapshot.data();
  const parsed = spaceCategorySchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    archivedAt: toOptionalDate(raw.archivedAt) ?? null,
    migratedAt: toOptionalDate(raw.migratedAt) ?? undefined,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
