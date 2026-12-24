import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { useStore } from "../../../store";
import {
  createTransaction,
  NewTransactionInput,
} from "../../../data/firebase/repositories/transactionsRepository";

export const useCreateTransaction = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = () => {
    // Prefijo sin `limitCount` a propósito: invalida todas las variantes
    // cacheadas de queryKeys.transactions(spaceId, *) (la cota chica del
    // formulario y, más adelante, la lista completa de S-05.6), no solo
    // una.
    if (activeSpaceId) {
      queryClient.invalidateQueries({ queryKey: ["space", activeSpaceId, "transactions"] });
    }
  };

  return useMutation({
    mutationFn: (input: NewTransactionInput) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return createTransaction(activeSpaceId, user.uid, input);
    },
    onSuccess: refresh,
    onError: (error) => onLateWrite(error, refresh),
  });
};
