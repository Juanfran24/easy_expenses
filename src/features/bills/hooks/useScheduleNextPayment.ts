import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { confirmCommand, onLateWrite, UnconfirmedWriteError } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { createBillWithFirstOccurrence, type NewBillInput } from "../../../data/firebase/repositories/billsRepository";
import type { RecurrenceRule } from "../../../models/Bill";
import { useStore } from "../../../store";
import { materializeBillOccurrences } from "../../recurrence/materializeBillOccurrences";
import { useHouseholdBillCommand } from "./useHouseholdBillCommand";
import { syncSavedHouseholdBill } from "./useHouseholdBillSync";

type NextPayment = {
  spaceId: string;
  household: boolean;
  bill: Omit<NewBillInput, "recurrence" | "reminderOffsetsDays"> & { recurrence: RecurrenceRule };
};

/** Creates the scheduled payment that follows an expense marked as repeating. */
export function useScheduleNextPayment() {
  const { user } = useAuth();
  const client = useQueryClient();
  const householdCommand = useHouseholdBillCommand();

  return useMutation({
    mutationFn: async ({ spaceId, household, bill: { currency, timezone, ...details } }: NextPayment) => {
      const uid = user?.uid;
      if (!uid) throw new Error("Usuario no autenticado");
      const { recurrence } = details;
      if (household) {
        const { billId, recovered } = await confirmCommand(householdCommand(spaceId, {
          action: "create",
          dueAt: recurrence.startsAt.toISOString(),
          bill: {
            ...details, defaultAccountId: details.defaultAccountId ?? null, reminderOffsetsDays: [],
            recurrence: { ...recurrence, startsAt: recurrence.startsAt.toISOString(), endsAt: null },
          },
        }));
        // «recovered» is the receipt of an earlier payment: this one was not saved.
        if (recovered) throw new Error("Se recuperó un pago anterior.");
        // The payment is saved; Plan generates the later dates when it opens.
        if (billId) {
          await syncSavedHouseholdBill(uid, spaceId, billId, true, () => useStore.getState().activeSpaceId === spaceId)
            .catch((error: unknown) => console.error("No se pudieron sincronizar las cuotas:", error));
        }
        return;
      }
      const { bill } = await createBillWithFirstOccurrence(spaceId, uid, {
        bill: { ...details, currency, timezone, reminderOffsetsDays: [] }, dueAt: recurrence.startsAt, attempt: {},
      });
      // Opening the app generates whatever is missing here.
      await materializeBillOccurrences(spaceId, bill)
        .catch((error: unknown) => console.error("No se pudieron generar las cuotas siguientes:", error));
    },
    onSettled: (_data, error, { spaceId }) => {
      const refresh = () => {
        void client.invalidateQueries({ queryKey: queryKeys.bills(spaceId) });
        void client.invalidateQueries({ queryKey: queryKeys.billOccurrences(spaceId) });
      };
      if (error instanceof UnconfirmedWriteError) onLateWrite(error, refresh);
      else refresh();
    },
  });
}
