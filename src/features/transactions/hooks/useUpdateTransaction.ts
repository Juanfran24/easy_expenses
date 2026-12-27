import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { useStore } from "../../../store";
import {
  TransactionUpdateInput,
  updateTransaction,
} from "../../../data/firebase/repositories/transactionsRepository";

export const useUpdateTransaction = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = (spaceId: string, includeGoals?: boolean, includeBills?: boolean) => {
    if (includeBills) queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(spaceId) });
    if (includeGoals) {
      queryClient.invalidateQueries({ queryKey: queryKeys.goals(spaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.goalContributions(spaceId) });
    }
    return queryClient.invalidateQueries({ queryKey: ["space", spaceId, "transactions"] });
  };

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
    onMutate: () => ({ spaceId: activeSpaceId }),
    onSuccess: ({ spaceId, goalContributionUndone, billPaymentUpdated }) => refresh(spaceId, goalContributionUndone, billPaymentUpdated),
    onError: (error, { patch }, scope) =>
      // Sin respuesta no se sabe si había un aporte o un pago ligados: se releen si el cambio pudo afectarlos.
      onLateWrite(error, () => {
        if (scope?.spaceId) void refresh(scope.spaceId, patch.status === "void", patch.amountMinor !== undefined);
      }),
  });
};
