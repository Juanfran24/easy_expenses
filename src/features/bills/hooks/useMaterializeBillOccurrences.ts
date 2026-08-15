import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bill } from "../../../models/Bill";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { materializeBillOccurrences } from "../../recurrence/materializeBillOccurrences";

// S-07.1: dispara el motor de recurrencia (features/recurrence/materializeBillOccurrences.ts)
// tras crear/editar una obligación con recurrencia (plan §8.4: "materialización
// de un horizonte de 90 días al crear/editar y al abrir la app"). No valida
// nada por su cuenta — `bill.recurrence == null` o `bill.active === false`
// hacen que la función interna sea un no-op seguro de llamar siempre.
export const useMaterializeBillOccurrences = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bill: Bill) => {
      if (!activeSpaceId) throw new Error("No hay un espacio activo");
      return materializeBillOccurrences(activeSpaceId, bill);
    },
    onSuccess: () => {
      if (activeSpaceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(activeSpaceId) });
      }
    },
  });
};
