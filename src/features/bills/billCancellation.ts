import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { deriveBillOccurrenceEffectiveStatus } from "./billInvariants";

/** What to do with what is due today or earlier when a bill stops repeating: the person may still owe it. */
export type DueChoice = "keep" | "skip";

const pendingByDueDate = (billId: string, occurrences: BillOccurrence[]) =>
  occurrences
    .filter((occurrence) => occurrence.billId === billId && occurrence.status === "scheduled")
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());

/** Splits what is still unpaid. Unlike BillsListV2, a payment due today goes with the overdue ones. */
export const summarizeStopRepeating = (
  bill: Pick<Bill, "id">,
  occurrences: BillOccurrence[],
  now: Date,
  timeZone: string,
): { upcoming: BillOccurrence[]; due: BillOccurrence[]; dueTotalMinor: number } => {
  const upcoming: BillOccurrence[] = [];
  const due: BillOccurrence[] = [];
  for (const occurrence of pendingByDueDate(bill.id, occurrences)) {
    const isUpcoming = deriveBillOccurrenceEffectiveStatus(occurrence, timeZone, now) === "scheduled";
    (isUpcoming ? upcoming : due).push(occurrence);
  }
  return { upcoming, due, dueTotalMinor: due.reduce((total, { amountMinor }) => total + amountMinor, 0) };
};

export const nextPendingAfter = (
  occurrence: BillOccurrence,
  occurrences: BillOccurrence[],
): BillOccurrence | null =>
  pendingByDueDate(occurrence.billId, occurrences)
    .find(({ id, dueAt }) => id !== occurrence.id && dueAt >= occurrence.dueAt) ?? null;
