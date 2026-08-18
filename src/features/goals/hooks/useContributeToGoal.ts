import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { ContributeToGoalInput, contributeToGoal } from "../../../data/firebase/repositories/goalContributionsRepository";
import { useStore } from "../../../store";

export const useContributeToGoal = () => { const { user } = useAuth(); const activeSpaceId = useStore((state) => state.activeSpaceId); const queryClient = useQueryClient(); return useMutation({ mutationFn: (input: ContributeToGoalInput) => { if (!user?.uid) throw new Error("Usuario no autenticado"); if (!activeSpaceId) throw new Error("No hay un espacio activo"); return contributeToGoal(activeSpaceId, user.uid, input); }, onSuccess: () => { if (!activeSpaceId) return; queryClient.invalidateQueries({ queryKey: queryKeys.goals(activeSpaceId) }); queryClient.invalidateQueries({ queryKey: queryKeys.goalContributions(activeSpaceId) }); queryClient.invalidateQueries({ queryKey: ["space", activeSpaceId, "transactions"] }); } }); };
