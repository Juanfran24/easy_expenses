// Helper compartido por las pruebas de pantalla de U-00.1. `useStore` es un
// módulo singleton (un solo `create()` a nivel de módulo); Jest le da una
// instancia nueva por archivo de prueba, pero dentro de un mismo archivo hay
// que resetear el estado entre tests para no arrastrar datos de uno a otro.

import { useStore, StoreState } from "@/src/store";

const initialSnapshot: StoreState = useStore.getState();

export const resetStore = (): void => {
  useStore.setState(initialSnapshot, true);
};

export const seedStore = (overrides: Partial<StoreState>): void => {
  useStore.setState(overrides);
};
