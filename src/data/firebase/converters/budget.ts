import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { z } from "zod";
import { SUPPORTED_CURRENCIES } from "../../../domain/money";
import { Budget } from "../../../models/Budget";
import { toDate } from "../../../utils";

const budgetSchema = z.object({
  periodKey: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  scope: z.enum(["total", "category"]),
  categoryId: z.string().min(1).optional(),
  limitMinor: z.number().int().positive(),
  currency: z.string().refine((value) => value in SUPPORTED_CURRENCIES),
  repeatsMonthly: z.boolean(),
  createdBy: z.string().min(1),
  schemaVersion: z.literal(2),
});

export const budgetFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): Budget => {
  const raw = snapshot.data();
  const parsed = budgetSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
