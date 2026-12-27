import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { z } from "zod";
import { SUPPORTED_CURRENCIES } from "../../../domain/money";
import { SavingsGoal } from "../../../models/SavingsGoal";
import { toDate, toOptionalDate } from "../../../utils";

const goalSchema = z.object({
  name: z.string().min(1),
  targetAmountMinor: z.number().int().positive(),
  currency: z.string().refine((value) => value in SUPPORTED_CURRENCIES),
  linkedAccountId: z.string().min(1).nullable().optional(),
  icon: z.string().min(1),
  color: z.string().min(1),
  status: z.enum(["active", "paused", "completed", "archived"]),
  createdBy: z.string().min(1),
  schemaVersion: z.literal(2),
});

export const goalFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): SavingsGoal => {
  const raw = snapshot.data();
  const parsed = goalSchema.parse(raw);
  return {
    id: snapshot.id,
    ...parsed,
    targetDate: toOptionalDate(raw.targetDate) ?? (raw.targetDate === null ? null : undefined),
    linkedAccountId: parsed.linkedAccountId ?? (raw.linkedAccountId === null ? null : undefined),
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
