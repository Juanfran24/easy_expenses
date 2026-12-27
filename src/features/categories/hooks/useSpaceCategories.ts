import { useQuery } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listSpaceCategories } from "../../../data/firebase/repositories/spaceCategoriesRepository";

// Primer consumidor real de lectura de `spaces/{spaceId}/categories`
// (ADR-0008, completado en S-05.5). A diferencia de `useCategories` (v1,
// legado, anclado a uid), esta ya vive bajo el espacio activo — mismo patrón
// que `useAccounts`.
export const useSpaceCategories = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);

  return useQuery({
    queryKey: queryKeys.spaceCategories(activeSpaceId ?? "no-space"),
    queryFn: () => listSpaceCategories(activeSpaceId as string),
    enabled: !!activeSpaceId,
  });
};
