import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  UndoRecurringOccurrenceConfirmationInput,
  undoRecurringOccurrenceConfirmation,
} from "../../../data/firebase/repositories/recurringOccurrencePaymentsRepository";

export const useUndoRecurringOccurrenceConfirmation = () => {
  const { user } = useAuth();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UndoRecurringOccurrenceConfirmationInput) => {
      if (!user?.uid) throw new Error("Usuario no autenticado");
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return undoRecurringOccurrenceConfirmation(activeSpaceId, user.uid, input);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.recurringOccurrences(activeSpaceId) });
        queryClient.invalidateQueries({ queryKey: ["space", activeSpaceId, "transactions"] });
      }
    },
  });
};
