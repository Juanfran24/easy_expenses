import { useQuery } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listAccounts } from "../../../data/firebase/repositories/accountsRepository";

// A diferencia de useCategories (aún ancladas a uid, ADR-0006), las cuentas
// ya viven bajo `spaces/{spaceId}/accounts` desde su creación (S-04.4) —
// la query depende de `activeSpaceId` (Zustand, S-04.3), no del usuario.
export const useAccounts = () => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);

  return useQuery({
    queryKey: queryKeys.accounts(activeSpaceId ?? "no-space"),
    queryFn: () => listAccounts(activeSpaceId as string),
    enabled: !!activeSpaceId,
  });
};
