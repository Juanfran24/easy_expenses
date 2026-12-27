import { useMutation, useQueryClient } from "@tanstack/react-query";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { GoalUpdateInput, updateGoal } from "../../../data/firebase/repositories/goalsRepository";
import { useStore } from "../../../store";

export const useUpdateGoal = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId); const queryClient = useQueryClient();
  const refresh = () => { if (activeSpaceId) queryClient.invalidateQueries({ queryKey: queryKeys.goals(activeSpaceId) }); };
  return useMutation({ mutationFn: ({ goalId, patch }: { goalId: string; patch: GoalUpdateInput }) => { if (!activeSpaceId) throw new Error("No hay un espacio activo"); return updateGoal(activeSpaceId, goalId, patch); }, onSuccess: refresh, onError: (error) => onLateWrite(error, refresh) });
};
