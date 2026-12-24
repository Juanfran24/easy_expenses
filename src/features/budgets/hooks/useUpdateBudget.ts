import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  BudgetUpdateInput,
  updateBudget,
} from "../../../data/firebase/repositories/budgetsRepository";

export const useUpdateBudget = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = () => {
    if (activeSpaceId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.budgets(activeSpaceId) });
    }
  };

  return useMutation({
    mutationFn: ({ budgetId, patch }: { budgetId: string; patch: BudgetUpdateInput }) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return updateBudget(activeSpaceId, budgetId, patch);
    },
    onSuccess: refresh,
    onError: (error) => onLateWrite(error, refresh),
  });
};
