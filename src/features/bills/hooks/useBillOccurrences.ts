import { useQuery } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listBillOccurrences } from "../../../data/firebase/repositories/billOccurrencesRepository";

// S-06.3: primer consumidor de lectura de `spaces/{spaceId}/billOccurrences`
// (S-06.1 dejó el repositorio sin hook). Sin `billId`: trae todas las
// ocurrencias del espacio — agrupar por vencidas/próximas/futuras/pagadas/
// omitidas es trabajo de la pantalla (billGrouping.ts), no de este hook.
export const useBillOccurrences = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);

  return useQuery({
    queryKey: queryKeys.billOccurrences(activeSpaceId ?? "no-space"),
    queryFn: () => listBillOccurrences(activeSpaceId as string),
    enabled: !!activeSpaceId,
  });
};
