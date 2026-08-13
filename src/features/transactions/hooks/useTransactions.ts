import { useQuery } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listTransactions } from "../../../data/firebase/repositories/transactionsRepository";

// Primer consumidor de lectura de `spaces/{spaceId}/transactions` (S-05.4
// dejó el repositorio sin hook). `limitCount` se pasa tal cual a la query de
// Firestore y entra en la key de React Query (ver queryKeys.transactions):
// el formulario v2 la usa acotada para derivar sugerencias recientes de
// cuenta/categoría, no para poblar una lista completa (eso es S-05.6).
export const useTransactions = (limitCount?: number) => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);

  return useQuery({
    queryKey: queryKeys.transactions(activeSpaceId ?? "no-space", limitCount),
    queryFn: () => listTransactions(activeSpaceId as string, limitCount),
    enabled: !!activeSpaceId,
  });
};
