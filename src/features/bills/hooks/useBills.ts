import { useQuery } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listBills } from "../../../data/firebase/repositories/billsRepository";

// S-06.3: primer consumidor de lectura de `spaces/{spaceId}/bills`
// (S-06.1 dejó el repositorio sin hook). Mismo patrón que useAccounts/
// useSpaceCategories: ancla al espacio activo, no al uid.
export const useBills = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);

  return useQuery({
    queryKey: queryKeys.bills(activeSpaceId ?? "no-space"),
    queryFn: () => listBills(activeSpaceId as string),
    enabled: !!activeSpaceId,
  });
};
