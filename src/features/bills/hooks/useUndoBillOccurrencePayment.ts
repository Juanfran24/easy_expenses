import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  UndoBillOccurrencePaymentInput,
  undoBillOccurrencePayment,
} from "../../../data/firebase/repositories/billPaymentsRepository";

// S-06.5/U-06.3: "deshacer con confirmación" (plan §8.3) — el `ConfirmDialog`
// vive en la pantalla (BillsListV2), este hook solo ejecuta el batch una vez
// confirmado. Misma invalidación que usePayBillOccurrence: la transacción
// anulada y la ocurrencia vuelta a "scheduled" deben reflejarse en ambas
// listas.
export const useUndoBillOccurrencePayment = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UndoBillOccurrencePaymentInput) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return undoBillOccurrencePayment(activeSpaceId, user.uid, input);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
        queryClient.invalidateQueries({ queryKey: ["space", activeSpaceId, "transactions"] });
      }
    },
  });
};
