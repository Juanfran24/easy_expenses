import { httpsCallable } from "firebase/functions";
import { z } from "zod";
import type { SerializedBill } from "../../../models/Bill";
import type { DueChoice } from "../../../features/bills/billCancellation";
import type { RecurrenceEditScope } from "../../../features/recurrence/recurrenceEngine";
import { getHouseholdFunctions } from "../householdFunctions";

type BillFields = Pick<SerializedBill,
  "name" | "defaultAmountMinor" | "categoryId" | "defaultAccountId" | "recurrence" | "reminderOffsetsDays" | "note"
>;

type SaveFields = { bill: BillFields; dueAt: string };
export type HouseholdBillCommand =
  | ({ action: "create" } & SaveFields)
  | ({
    action: "edit"; billId: string; occurrenceId: string; expectedRevision: number;
    expectedStatus: "scheduled" | "paid" | "skipped"; scope?: RecurrenceEditScope; reanchor: boolean;
  } & SaveFields)
  | { action: "pay"; occurrenceId: string; expectedRevision?: number; expectedAmountMinor?: number; expectedDueAt?: string; accountId?: string; paidAt?: string }
  | { action: "undo"; occurrenceId: string; transactionId: string }
  | { action: "skip"; occurrenceId: string; expectedRevision: number }
  | { action: "stopRepeating"; billId: string; expectedRevision: number; due: DueChoice };

type HouseholdBillRequest = { spaceId: string } & (
  | (HouseholdBillCommand & { requestId: string; expectedActor: string })
  | { action: "materialize"; billId: string }
);

const resultSchema = z.object({
  billId: z.string().min(1).optional(),
  occurrenceId: z.string().min(1).optional(),
  occurrenceIds: z.array(z.string().min(1)).optional(),
  transactionId: z.string().min(1).optional(),
  recovered: z.boolean().optional(),
});

export async function manageHouseholdBill(input: HouseholdBillRequest) {
  const callable = httpsCallable<HouseholdBillRequest, unknown>(getHouseholdFunctions(), "manageHouseholdBill");
  // Todas las fechas viajan como ISO; httpsCallable convertiría undefined en null.
  const payload: HouseholdBillRequest = JSON.parse(JSON.stringify(input));
  return resultSchema.parse((await callable(payload)).data);
}
