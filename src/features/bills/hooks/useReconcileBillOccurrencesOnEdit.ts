import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bill, RecurrenceRule } from "../../../models/Bill";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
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
    mutationFn: (params: ReconcileBillOccurrencesInput) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      if (!bill) throw new Error("No hay una obligación para reconciliar");
      return reconcileBillOccurrencesOnEdit(activeSpaceId, bill, params);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
      }
    },
  });
};
