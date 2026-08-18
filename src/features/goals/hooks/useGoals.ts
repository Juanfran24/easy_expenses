import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listGoals } from "../../../data/firebase/repositories/goalsRepository";
import { useStore } from "../../../store";

export const useGoals = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  return useQuery({ queryKey: queryKeys.goals(activeSpaceId ?? "no-space"), queryFn: () => listGoals(activeSpaceId as string), enabled: !!activeSpaceId });
};
