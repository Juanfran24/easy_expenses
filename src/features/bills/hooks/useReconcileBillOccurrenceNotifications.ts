import { useMutation } from "@tanstack/react-query";
import { Bill } from "../../../models/Bill";
import { BillOccurrence } from "../../../models/BillOccurrence";
import { useStore } from "../../../store";
import { reconcileBillOccurrenceNotifications } from "../../notifications/billOccurrenceNotifications";

interface ReconcileBillOccurrenceNotificationsInput {
  bill: Bill;
  occurrence: BillOccurrence;
}

export const useReconcileBillOccurrenceNotifications = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);

  return useMutation({
    mutationFn: ({ bill, occurrence }: ReconcileBillOccurrenceNotificationsInput) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return reconcileBillOccurrenceNotifications(activeSpaceId, bill, occurrence);
    },
  });
};
