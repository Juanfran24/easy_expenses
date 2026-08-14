import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { BillUpdateInput, updateBill } from "../../../data/firebase/repositories/billsRepository";

export const useUpdateBill = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ billId, patch }: { billId: string; patch: BillUpdateInput }) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return updateBill(activeSpaceId, billId, patch);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.bills(activeSpaceId) });
      }
    },
  });
};
