import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  createBillOccurrence,
  NewBillOccurrenceInput,
} from "../../../data/firebase/repositories/billOccurrencesRepository";

// S-06.4: crea la primera ocurrencia de una obligación nueva. Materializar
// las siguientes ocurrencias de una `recurrence` es PR-07 (S-07.1) — esta
// sesión solo crea la que trae la fecha de vencimiento del formulario.
export const useCreateBillOccurrence = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: NewBillOccurrenceInput) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return createBillOccurrence(activeSpaceId, input);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
      }
    },
  });
};
