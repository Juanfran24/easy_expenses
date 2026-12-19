import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { useHouseholdBillCommand } from "./useHouseholdBillCommand";
import {
  PayBillOccurrenceInput,
  payBillOccurrence,
} from "../../../data/firebase/repositories/billPaymentsRepository";

// S-06.5: batch atómico de "Marcar pagado" (plan §8.3). Invalida
// billOccurrences (la ocurrencia pasa a "paid") y el prefijo completo de
// transactions (la nueva transacción de gasto debe verse en el listado y en
// cualquier saldo derivado, mismo criterio que useCreateTransaction) — Home,
// presupuesto y reportes todavía no tienen query propia que invalidar (PR-08/
// PR-09/PR-10, no construidos).
export const usePayBillOccurrence = (household = false) => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const householdCommand = useHouseholdBillCommand();

  return useMutation({
    mutationFn: (input: PayBillOccurrenceInput & {
      expectedRevision?: number; expectedAmountMinor?: number; expectedDueAt?: string;
    }) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      if (household) return householdCommand(activeSpaceId, {
        ...input, action: "pay", paidAt: input.paidAt?.toISOString(),
      });
      return payBillOccurrence(activeSpaceId, user.uid, input);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
        queryClient.invalidateQueries({ queryKey: ["space", activeSpaceId, "transactions"] });
      }
    },
  });
};
