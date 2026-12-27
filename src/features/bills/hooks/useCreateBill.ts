import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  createBillWithFirstOccurrence,
  type NewBillWithFirstOccurrence,
} from "../../../data/firebase/repositories/billsRepository";

// S-06.4: crea la obligación con la cuota que trae la fecha del formulario.
// Las siguientes las genera useMaterializeBillOccurrences (S-07.1).
export const useCreateBill = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = () => {
    if (activeSpaceId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.bills(activeSpaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
    }
  };

  return useMutation({
    mutationFn: (input: NewBillWithFirstOccurrence) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return createBillWithFirstOccurrence(activeSpaceId, user.uid, input);
    },
    onSuccess: refresh,
    onError: (error) => onLateWrite(error, refresh),
  });
};
