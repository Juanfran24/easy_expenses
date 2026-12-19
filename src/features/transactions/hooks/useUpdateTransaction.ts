import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import {
  TransactionUpdateInput,
  updateTransaction,
} from "../../../data/firebase/repositories/transactionsRepository";

export const useUpdateTransaction = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      transactionId,
      patch,
    }: {
      transactionId: string;
      patch: TransactionUpdateInput;
    }) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      const updated = await updateTransaction(activeSpaceId, transactionId, user.uid, patch);
      return { ...updated, spaceId: activeSpaceId };
    },
    onSuccess: ({ spaceId }) =>
      queryClient.invalidateQueries({ queryKey: ["space", spaceId, "transactions"] }),
  });
};
