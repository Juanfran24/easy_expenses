import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { getGoalContributionByTransaction } from "../../../data/firebase/repositories/goalContributionsRepository";
import { useStore } from "../../../store";

export const useGoalContributionForTransaction = (transactionId: string, enabled: boolean) => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);

  return useQuery({
    // Cuelga de la clave de los aportes: se actualiza al aportar o deshacer.
    queryKey: [...queryKeys.goalContributions(activeSpaceId ?? "no-space"), "transaction", transactionId],
    queryFn: () => getGoalContributionByTransaction(activeSpaceId as string, transactionId),
    enabled: enabled && !!activeSpaceId,
  });
};
