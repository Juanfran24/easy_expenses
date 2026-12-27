import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { ContributeToGoalInput, contributeToGoal } from "../../../data/firebase/repositories/goalContributionsRepository";
import { useStore } from "../../../store";
import { GoalContributionAlreadySavedError } from "../goalInvariants";

export const useContributeToGoal = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = () => {
    if (!activeSpaceId) return;
    queryClient.invalidateQueries({ queryKey: queryKeys.goals(activeSpaceId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.goalContributions(activeSpaceId) });
    queryClient.invalidateQueries({ queryKey: ["space", activeSpaceId, "transactions"] });
  };

  return useMutation({
    mutationFn: (input: ContributeToGoalInput) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return contributeToGoal(activeSpaceId, user.uid, input);
    },
    onSuccess: refresh,
    onError: (error) => {
      // El aporte ya existe: la lista que se ve todavía no lo tiene.
      if (error instanceof GoalContributionAlreadySavedError) refresh();
      else onLateWrite(error, refresh);
    },
  });
};
