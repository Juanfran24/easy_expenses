import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { onLateWrite } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  BillOccurrenceUpdateInput,
  updateBillOccurrence,
} from "../../../data/firebase/repositories/billOccurrencesRepository";

// S-06.4: el formulario solo envía `dueAt`/`amountMinor` en el patch —
// nunca `status` (eso es el batch de S-06.5). Editar una obligación pagada
// no la reabre porque este hook, por construcción, no tiene forma de
// tocar el estado.
export const useUpdateBillOccurrence = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();
  const refresh = () => {
    if (activeSpaceId) {
      queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
    }
  };

  return useMutation({
    mutationFn: ({
      occurrenceId,
      patch,
    }: {
      occurrenceId: string;
      patch: BillOccurrenceUpdateInput;
    }) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return updateBillOccurrence(activeSpaceId, occurrenceId, patch);
    },
    onSuccess: refresh,
    onError: (error) => onLateWrite(error, refresh),
  });
};
