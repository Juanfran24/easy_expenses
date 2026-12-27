import { useQuery } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listBudgets } from "../../../data/firebase/repositories/budgetsRepository";

export const useBudgets = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  return useQuery({
    queryKey: queryKeys.budgets(activeSpaceId ?? "no-space"),
    queryFn: () => listBudgets(activeSpaceId as string),
    enabled: !!activeSpaceId,
  });
};
