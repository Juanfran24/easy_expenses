import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { createBill, NewBillInput } from "../../../data/firebase/repositories/billsRepository";

// S-06.4: primer consumidor de escritura de `spaces/{spaceId}/bills`
// (S-06.1 solo dejó el repositorio). Mismo patrón que useCreateAccount.
export const useCreateBill = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: NewBillInput) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return createBill(activeSpaceId, user.uid, input);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.bills(activeSpaceId) });
      }
    },
  });
};
