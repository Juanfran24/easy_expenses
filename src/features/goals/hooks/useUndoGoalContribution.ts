import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { undoGoalContribution } from "../../../data/firebase/repositories/goalContributionsRepository";
import { useStore } from "../../../store";

export const useUndoGoalContribution = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = (spaceId: string) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.goals(spaceId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.goalContributions(spaceId) });
    queryClient.invalidateQueries({ queryKey: ["space", spaceId, "transactions"] });
  };

  return useMutation({
    mutationFn: async (contributionId: string) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      await undoGoalContribution(activeSpaceId, user.uid, contributionId);
      return { spaceId: activeSpaceId };
    },
    onMutate: () => ({ spaceId: activeSpaceId }),
    onSuccess: ({ spaceId }) => refresh(spaceId),
    onError: (error, _contributionId, scope) => onLateWrite(error, () => { if (scope?.spaceId) refresh(scope.spaceId); }),
  });
};
