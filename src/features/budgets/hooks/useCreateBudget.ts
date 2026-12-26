import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  createBudget,
  NewBudgetInput,
} from "../../../data/firebase/repositories/budgetsRepository";

export const useCreateBudget = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = () => {
    if (activeSpaceId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.budgets(activeSpaceId) });
    }
  };

  return useMutation({
    mutationFn: (input: NewBudgetInput) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return createBudget(activeSpaceId, user.uid, input);
    },
    onSuccess: refresh,
    onError: (error) => onLateWrite(error, refresh),
  });
};
