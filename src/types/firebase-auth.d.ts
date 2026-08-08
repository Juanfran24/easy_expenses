import type { Persistence, ReactNativeAsyncStorage } from "firebase/auth";

// El SDK de Firebase solo declara `getReactNativePersistence` en su build
// específico de React Native (index.rn.d.ts), que `tsc` no resuelve. La
// función sí existe en tiempo de ejecución; esto solo restaura su tipo.
declare module "firebase/auth" {
  export function getReactNativePersistence(
    storage: ReactNativeAsyncStorage
  ): Persistence;
}
