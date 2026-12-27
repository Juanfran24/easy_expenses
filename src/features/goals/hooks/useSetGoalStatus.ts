import { useMutation, useQueryClient } from "@tanstack/react-query";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { setGoalStatus } from "../../../data/firebase/repositories/goalsRepository";
import { GoalStatus } from "../../../models/SavingsGoal";
import { useStore } from "../../../store";

export const useSetGoalStatus = () => { const activeSpaceId = useStore((state) => state.activeSpaceId); const queryClient = useQueryClient(); const refresh = () => { if (activeSpaceId) queryClient.invalidateQueries({ queryKey: queryKeys.goals(activeSpaceId) }); }; return useMutation({ mutationFn: ({ goalId, status }: { goalId: string; status: GoalStatus }) => { if (!activeSpaceId) throw new Error("No hay un espacio activo"); return setGoalStatus(activeSpaceId, goalId, status); }, onSuccess: refresh, onError: (error) => onLateWrite(error, refresh) }); };
