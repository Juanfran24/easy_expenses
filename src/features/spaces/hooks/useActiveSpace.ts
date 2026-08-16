import { useStore } from "@/src/store";
import { useUserSpaces, UserSpace } from "./useUserSpaces";

export interface UseActiveSpaceResult {
  activeSpaceId: string | null;
  activeSpace: UserSpace | null;
  spaces: UserSpace[];
  // Anexo §4.3: "no mezclar información de dos espacios durante loading o
  // transición". Cubre dos casos con el mismo booleano: la carga inicial de
  // `useUserSpaces()` y el instante entre iniciar sesión y que
  // `AuthProvider` fije `activeSpaceId` (o un `activeSpaceId` que todavía no
  // aparece en `spaces` recién resuelto) — en ambos, `activeSpace` es `null`
  // y un consumidor no debe mostrar el espacio anterior ni uno a medias.
  isLoading: boolean;
  error: unknown;
  switchSpace: (spaceId: string) => void;
}

// Cruza el `activeSpaceId` de Zustand (S-04.3: único dato de Space en el
// store) contra la lista de espacios reales del usuario (`useUserSpaces`,
// React Query) — el cruce que U-04.2 dejó pendiente explícitamente para
// resolver el slot `activeSpaceLabel` de `AppTopBar`.
export const useActiveSpace = (): UseActiveSpaceResult => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const switchSpace = useStore((state) => state.setActiveSpaceId);
  const { data: spaces = [], isLoading: isLoadingSpaces, error } = useUserSpaces();

  const activeSpace = spaces.find((entry) => entry.space.id === activeSpaceId) ?? null;

  return {
    activeSpaceId,
    activeSpace,
    spaces,
    isLoading: isLoadingSpaces || (activeSpaceId !== null && activeSpace === null),
    error,
    switchSpace,
  };
};
