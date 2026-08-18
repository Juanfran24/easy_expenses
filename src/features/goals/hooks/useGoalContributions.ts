import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listGoalContributions } from "../../../data/firebase/repositories/goalContributionsRepository";
import { useStore } from "../../../store";

export const useGoalContributions = () => { const activeSpaceId = useStore((state) => state.activeSpaceId); return useQuery({ queryKey: queryKeys.goalContributions(activeSpaceId ?? "no-space"), queryFn: () => listGoalContributions(activeSpaceId as string), enabled: !!activeSpaceId }); };
