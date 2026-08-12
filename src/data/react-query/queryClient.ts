import { QueryClient } from "@tanstack/react-query";

// ADR-0002 / plan §11: React Query es la única capa de acceso a datos
// remotos (Firestore). Un solo cliente para toda la app, exportado como
// singleton para que código fuera del árbol de React (p.ej. AuthProvider al
// cerrar sesión) pueda invalidar/limpiar cache sin pasar por contexto.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});
