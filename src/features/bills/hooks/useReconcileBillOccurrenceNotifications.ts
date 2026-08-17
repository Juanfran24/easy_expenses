import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bill } from "../../../models/Bill";
import { BillOccurrence } from "../../../models/BillOccurrence";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { reconcileBillOccurrenceNotifications } from "../../notifications/billOccurrenceNotifications";

interface ReconcileBillOccurrenceNotificationsInput {
  bill: Bill;
  occurrence: BillOccurrence;
}

export const useReconcileBillOccurrenceNotifications = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ bill, occurrence }: ReconcileBillOccurrenceNotificationsInput) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return reconcileBillOccurrenceNotifications(activeSpaceId, bill, occurrence);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
      }
    },
  });
};
