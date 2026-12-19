import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { manageHouseholdBill } from "../../../data/firebase/repositories/householdBillsRepository";
import { listBills } from "../../../data/firebase/repositories/billsRepository";
import { listBillOccurrences } from "../../../data/firebase/repositories/billOccurrencesRepository";
import type { Bill } from "../../../models/Bill";
import type { BillOccurrence } from "../../../models/BillOccurrence";
import { reconcileHouseholdBillReminders } from "../../notifications/householdBillReminders";

export async function syncSavedHouseholdBill(
  uid: string, spaceId: string, billId: string, recurring: boolean, isCurrent: () => boolean,
) {
  if (recurring) await manageHouseholdBill({ action: "materialize", spaceId, billId });
  if (!isCurrent()) return;
  const [bills, occurrences] = await Promise.all([listBills(spaceId), listBillOccurrences(spaceId)]);
  await reconcileHouseholdBillReminders(uid, spaceId, bills, occurrences, isCurrent);
}

export function useHouseholdBillSync(
  spaceId: string | null,
  canWrite: boolean,
  bills: Bill[] | undefined,
  occurrences: BillOccurrence[] | undefined,
) {
  const { user } = useAuth();
  const uid = user?.uid;
  const queryClient = useQueryClient();
  const recurring = bills?.filter((bill) => bill.active && bill.recurrence) ?? [];
  const materialization = useQuery({
    queryKey: ["space", spaceId, "householdBillMaterialization", uid,
      recurring.map((bill) => [bill.id, bill.householdRevision ?? 0])],
    enabled: !!spaceId && !!uid && canWrite && recurring.length > 0,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!spaceId) return [];
      let created = 0;
      const failed: string[] = [];
      for (const bill of recurring) {
        if (signal.aborted) break;
        try {
          const result = await manageHouseholdBill({ action: "materialize", spaceId, billId: bill.id });
          created += result.occurrenceIds?.length ?? 0;
        } catch {
          failed.push(bill.name);
        }
      }
      if (created > 0) await queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(spaceId) });
      return failed;
    },
  });

  useEffect(() => {
    if (!uid || !spaceId || !bills || !occurrences) return;
    let current = true;
    void reconcileHouseholdBillReminders(uid, spaceId, bills, occurrences, () => current).catch((error) => {
      if (current) console.error("No se pudieron sincronizar los recordatorios del Hogar:", error);
    });
    return () => { current = false; };
  }, [uid, spaceId, bills, occurrences]);

  return { refetch: materialization.refetch, failed: materialization.data ?? [] };
}
