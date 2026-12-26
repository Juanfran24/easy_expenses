import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { NewGoalInput, createGoal } from "../../../data/firebase/repositories/goalsRepository";
import { useStore } from "../../../store";

export const useCreateGoal = () => {
  const { user } = useAuth(); const activeSpaceId = useStore((state) => state.activeSpaceId); const queryClient = useQueryClient();
  const refresh = () => { if (activeSpaceId) queryClient.invalidateQueries({ queryKey: queryKeys.goals(activeSpaceId) }); };
  return useMutation({ mutationFn: (input: NewGoalInput) => { if (!user?.uid) throw new Error("Usuario no autenticado"); if (!activeSpaceId) throw new Error("No hay un espacio activo"); return createGoal(activeSpaceId, user.uid, input); }, onSuccess: refresh, onError: (error) => onLateWrite(error, refresh) });
};
