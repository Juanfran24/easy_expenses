// Setup global del proyecto "components" (jest.config.js, S-04.2).
//
// `notifyManager` (query-core) es un singleton por proceso/worker de Jest.
// Sin este ajuste, CUALQUIER prueba que toque un QueryClient —incluida
// AuthProvider.test.tsx, que usa a propósito el `queryClient` singleton de
// producción (src/data/react-query/queryClient.ts), no uno aislado por
// test— programa sus notificaciones con `setTimeout(fn, 0)` real (ver
// node_modules/@tanstack/query-core/src/notifyManager.ts: `schedule()`
// llama siempre a `scheduleFn(() => notifyFn(callback))`, y el `scheduleFn`
// por defecto es un `setTimeout` de macrotarea). Ese timer real, si queda
// vivo al terminar el archivo, es lo que producía "A worker process has
// failed to exit gracefully" en la suite completa — no aparecía nunca
// ejecutando un archivo suelto porque ahí el proceso siempre llega a
// cerrarse antes de que el timer estorbe.
//
// Poner las tres llamadas aquí (en vez de solo en
// src/test/queryClientTestHelpers.tsx) cubre también los archivos que nunca
// importan ese helper pero sí ejercitan el queryClient de producción.
import { notifyManager } from "@tanstack/react-query";

notifyManager.setScheduler((callback) => callback());
notifyManager.setNotifyFunction((fn) => fn());
notifyManager.setBatchNotifyFunction((fn) => fn());
