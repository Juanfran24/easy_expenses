import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bill, RecurrenceRule } from "../../../models/Bill";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { cancelBillOccurrenceNotifications } from "../../notifications/billOccurrenceNotifications";
import {
  reconcileBillOccurrencesOnEdit,
} from "../../recurrence/materializeBillOccurrences";
import { RecurrenceEditScope } from "../../recurrence/recurrenceEngine";

interface ReconcileBillOccurrencesInput {
  newRecurrence: RecurrenceRule;
  scope: RecurrenceEditScope;
  excludeOccurrenceId?: string;
  horizonDays?: number;
}

export const useReconcileBillOccurrencesOnEdit = (
  bill: Pick<Bill, "id" | "timezone"> | undefined
) => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: ReconcileBillOccurrencesInput) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      if (!bill) throw new Error("No hay una obligación para reconciliar");
      const removed = await reconcileBillOccurrencesOnEdit(activeSpaceId, bill, params);
      await cancelBillOccurrenceNotifications(activeSpaceId, removed)
        .catch((error: unknown) => console.error("No se pudieron cancelar los recordatorios:", error));
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
      }
    },
  });
};
