import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { z } from "zod";
import { SUPPORTED_CURRENCIES } from "../../../domain/money";
import { GoalContribution } from "../../../models/GoalContribution";
import { toDate } from "../../../utils";

const goalContributionSchema = z
  .object({
    goalId: z.string().min(1),
    amountMinor: z.number().int().positive(),
    currency: z.string().refine((value) => value in SUPPORTED_CURRENCIES),
    source: z.enum(["transfer", "manual"]),
    transactionId: z.string().min(1).optional(),
    sourceAccountId: z.string().min(1).optional(),
    note: z.string().optional(),
    createdBy: z.string().min(1),
    schemaVersion: z.literal(2),
  })
  .superRefine((value, context) => {
    const hasTransferFields = !!value.transactionId && !!value.sourceAccountId;
    if ((value.source === "transfer") !== hasTransferFields) {
      context.addIssue({
        code: "custom",
        message: "transactionId y sourceAccountId deben estar presentes solo en transferencias",
      });
    }
  });

export const goalContributionFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): GoalContribution => {
  const raw = snapshot.data();
  const parsed = goalContributionSchema.parse(raw);
  return {
    id: snapshot.id,
    ...parsed,
    occurredAt: toDate(raw.occurredAt),
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
};
