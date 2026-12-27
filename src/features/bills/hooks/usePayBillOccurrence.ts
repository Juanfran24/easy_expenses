import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import { confirmCommand, onLateWrite } from "../../../data/firebase/documentAccess";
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
  const refresh = (spaceId: string | null) => {
    if (spaceId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(spaceId) });
      queryClient.invalidateQueries({ queryKey: ["space", spaceId, "transactions"] });
    }
  };

  return useMutation({
    mutationFn: (input: PayBillOccurrenceInput & {
      expectedRevision?: number; expectedAmountMinor?: number; expectedDueAt?: string;
    }) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      if (household) return confirmCommand(householdCommand(activeSpaceId, {
        ...input, action: "pay", paidAt: input.paidAt?.toISOString(),
      }));
      return payBillOccurrence(activeSpaceId, user.uid, input);
    },
    onMutate: () => ({ spaceId: activeSpaceId }),
    onSuccess: (_result, _input, scope) => refresh(scope.spaceId),
    onError: (error, _input, scope) => onLateWrite(error, () => refresh(scope?.spaceId ?? null)),
  });
};
