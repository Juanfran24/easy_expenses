import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  AccountUpdateInput,
  updateAccount,
} from "../../../data/firebase/repositories/accountsRepository";

export const useUpdateAccount = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      accountId,
      patch,
    }: {
      accountId: string;
      patch: AccountUpdateInput;
    }) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return updateAccount(activeSpaceId, accountId, patch);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.accounts(activeSpaceId) });
      }
    },
  });
};
