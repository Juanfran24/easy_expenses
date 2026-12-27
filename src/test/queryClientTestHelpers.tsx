// Helper compartido por pruebas de pantallas migradas a React Query
// (S-04.2). `retry: false` evita que un mock rechazado reintente y alargue
// la prueba. Cada test crea su propio QueryClient (ver createTestQueryClient
// en cada beforeEach) para no compartir cache entre pruebas — eso ya basta
// para el aislamiento; `gcTime: 0` se probó y se descartó: programa un
// timer de recolección a 0ms que puede disparar después de que Jest
// desmonte el entorno del archivo ("import a file after the Jest
// environment has been torn down"), filtrándose entre archivos de prueba.
//
// La notificación síncrona de `notifyManager` (necesaria para que
// `await act(async () => {...})` refleje los datos resueltos sin esperas
// adicionales) se configura una sola vez, de forma global, en
// src/test/jestSetupReactQuery.ts (setupFilesAfterEnv del proyecto
// "components" en jest.config.js) — no aquí, para cubrir también archivos
// que ejercitan el queryClient de producción sin importar este helper.
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export const createTestQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

export const withQueryClient = (
  children: React.ReactNode,
  client: QueryClient = createTestQueryClient()
): React.ReactElement => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
