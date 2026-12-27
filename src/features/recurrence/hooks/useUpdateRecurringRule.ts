import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  RecurringRuleUpdateInput,
  updateRecurringRule,
} from "../../../data/firebase/repositories/recurringRulesRepository";

export const useUpdateRecurringRule = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ruleId, patch }: { ruleId: string; patch: RecurringRuleUpdateInput }) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return updateRecurringRule(activeSpaceId, ruleId, patch);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.recurringRules(activeSpaceId) });
      }
    },
  });
};
