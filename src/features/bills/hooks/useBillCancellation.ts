import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { skipBillOccurrence, stopRepeatingBill } from "../../../data/firebase/repositories/billOccurrencesRepository";
import type { HouseholdBillCommand } from "../../../data/firebase/repositories/householdBillsRepository";
import type { Bill } from "../../../models/Bill";
import type { BillOccurrence } from "../../../models/BillOccurrence";
import { useStore } from "../../../store";
import { useActiveSpace } from "../../spaces";
import type { RecurrenceEditScope } from "../../recurrence/recurrenceEngine";
import type { DueChoice } from "../billCancellation";
import { useHouseholdBillCommand } from "./useHouseholdBillCommand";
import { syncSavedHouseholdBill } from "./useHouseholdBillSync";

const cancelReminders = (notificationIds: string[]) =>
  Promise.all(notificationIds.map((id) =>
    Notifications.cancelScheduledNotificationAsync(id).catch((error: unknown) => {
      console.error("No se pudo cancelar un recordatorio:", error);
    })
  ));

/** `personal` resolves to the reminders that the write left without a payment. */
const useBillCancellation = <Input extends { bill: Bill }>(
  personal: (spaceId: string, input: Input) => Promise<string[]>,
  household: (input: Input) => HouseholdBillCommand,
) => {
  const { user } = useAuth();
  const { activeSpace } = useActiveSpace();
  const client = useQueryClient();
  const householdCommand = useHouseholdBillCommand();

  return useMutation({
    mutationFn: async (input: Input) => {
      const uid = user?.uid;
      if (!uid) throw new Error("Usuario no autenticado");
      if (!activeSpace) throw new Error("No hay un espacio activo");
      const { id: spaceId, type } = activeSpace.space;
      try {
        if (type === "household") {
          await householdCommand(spaceId, household(input));
          // The change is saved: do not make the person wait for the reminders.
          void syncSavedHouseholdBill(uid, spaceId, input.bill.id, false, () => useStore.getState().activeSpaceId === spaceId)
            .catch((error: unknown) => console.error("No se pudieron sincronizar los recordatorios:", error));
        } else {
          await cancelReminders(await personal(spaceId, input));
        }
      } finally {
        // Also after an error: the usual cause is that the list on screen is out of date.
        void client.invalidateQueries({ queryKey: queryKeys.bills(spaceId) });
        void client.invalidateQueries({ queryKey: queryKeys.billOccurrences(spaceId) });
      }
    },
  });
};

export const useSkipBillOccurrence = () =>
  useBillCancellation<{ bill: Bill; occurrence: BillOccurrence }>(
    (spaceId, { occurrence }) => skipBillOccurrence(spaceId, occurrence.id),
    ({ bill, occurrence }) => ({
      action: "skip", occurrenceId: occurrence.id, expectedRevision: bill.householdRevision ?? 0,
    }),
  );

/** `edited` is for the Personal form; in a shared space that form sends one `edit` command instead. */
export const useStopRepeatingBill = () =>
  useBillCancellation<{
    bill: Bill; due: DueChoice; edited?: { occurrenceId: string; scope: RecurrenceEditScope };
  }>(
    (spaceId, { bill, due, edited }) => stopRepeatingBill(spaceId, bill.id, due, edited),
    ({ bill, due }) => ({
      action: "stopRepeating", billId: bill.id, expectedRevision: bill.householdRevision ?? 0, due,
    }),
  );
