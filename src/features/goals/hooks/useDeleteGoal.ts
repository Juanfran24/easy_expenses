import { useMutation, useQueryClient } from "@tanstack/react-query";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { deleteGoal } from "../../../data/firebase/repositories/goalsRepository";
import { useStore } from "../../../store";

export const useDeleteGoal = () => { const activeSpaceId = useStore((state) => state.activeSpaceId); const queryClient = useQueryClient(); const refresh = () => { if (activeSpaceId) queryClient.invalidateQueries({ queryKey: queryKeys.goals(activeSpaceId) }); }; return useMutation({ mutationFn: (goalId: string) => { if (!activeSpaceId) throw new Error("No hay un espacio activo"); return deleteGoal(activeSpaceId, goalId); }, onSuccess: refresh, onError: (error) => onLateWrite(error, refresh) }); };
