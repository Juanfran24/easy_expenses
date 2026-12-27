# Autorización de privacidad para Android — Plan de implementación

> **Para la implementación:** usar `executing-plans` en esta sesión o `subagent-driven-development` si el usuario elige delegar. Las casillas registran el avance.

**Objetivo:** informar y obtener autorización antes del alta por correo o por Google, con un comprobante recuperable.

**Arquitectura:** el cliente presenta un aviso versionado antes de llamar a Firebase Auth. Una función autenticada guarda un comprobante idempotente bajo `users/{uid}`. El proveedor de autenticación retiene la sesión nueva hasta resolver el comprobante; la recuperación usa la misma identidad de Firebase.

**Tecnologías:** React Native, Expo, TypeScript, Zod, Firebase Auth, Functions, Firestore, Jest.

**Diseño:** [Autorización de privacidad para Android](../specs/2026-12-05-autorizacion-privacidad-android-design.md).

## Restricciones

- Mostrar el boceto en navegador con datos sintéticos antes de editar el flujo real.
- Mantener Midnight Emerald y la navegación actual. Preservar las sesiones, el acceso con correo de las cuentas existentes y los datos de los espacios.
- Registrar versión y fecha sin duplicar correo, credenciales ni datos financieros. Ante un intento de atribución incierta, pedir confirmación explícita.
- Usar un proyecto de emuladores `demo-*`. Pedir `SI` antes de instalar otra compilación en el S23. La QA física de iOS queda fuera del alcance actual.

## Casos que necesitan pruebas

- Firebase autentica antes de que se resuelva la llamada de consentimiento: la sesión todavía no prepara Personal.
- Firebase notifica una cuenta de correo no verificada antes de terminar el alta: no cerrar la sesión antes de registrar la autorización.
- El servidor guarda el comprobante, pero se pierde la respuesta: repetir solo la llamada de consentimiento conserva la primera fecha.
- Una sesión de Google se cancela o cambia de UID durante la recuperación: no atribuir la autorización a otra identidad.
- Una eliminación empieza a la vez que se registra la autorización: la transacción y el bloqueo impiden recrear datos de la cuenta.

## 1. Boceto y recorrido de navegador

- [x] Preparar un boceto temporal a 375 px con datos ficticios: Registro con la casilla marcada y desmarcada; Inicio de sesión con el aviso de Google abierto.
- [x] Abrir y compartir el boceto en Edge antes de editar código de producción. Comprobar a 375 px sin desborde horizontal los focos independientes, el zoom 2× y el regreso a Inicio de sesión al cancelar.

## 2. Comprobante en Firebase

**Archivos:** `functions/privacyConsent.js`, `functions/privacyConsent.emulator.test.js`, `functions/index.js`. Reutilizar `assertAccountWritable` de `functions/householdAccess.js` y la limpieza recursiva que ya ejecuta `functions/accountDeletionWorker.js`.

**Contrato:** callable `recordPrivacyConsent({ version: string, expectedUid: string }) → { version: string }`. El servidor valida la versión vigente (`v1`) y exige que `expectedUid` coincida con `request.auth.uid`. Usa solo el UID autenticado para guardar `acceptedAt` en `users/{uid}/privacyConsents/{version}`.

- [x] Comprobar que el nuevo callable aún no existe (HTTP 404) con las pruebas de autenticación y validación, concurrencia y bloqueo por eliminación.
- [x] Registrar el callable. En una sola transacción, leer el bloqueo y el comprobante; crear el documento con fecha del servidor solo si no existe. Confirmar que las reglas actuales impiden la escritura directa a esa ruta.
- [x] Verificar seis casos en los emuladores y 214 pruebas de reglas. En el worktree de Windows fue necesario pasar `--testMatch '**/test/firestore-rules/**/*.test.ts'` a Jest porque el patrón con `<rootDir>` no detectó pruebas.

## 3. Autorización y recuperación en la app

**Archivos:** `src/features/privacy-consent/` para aviso, cliente y estado de recuperación; `src/screens/Authentication/{Register,Login}/index.tsx` y sus pruebas; `src/context/AuthContext/AuthProvider.tsx`, su contrato y pruebas; `src/hooks/useGoogleAuth.tsx`. Reutilizar `EXPO_PUBLIC_PRIVACY_POLICY_URL`. Revisar `src/layout/index.tsx` como punto de entrada para mostrar recuperación antes de montar las vistas de espacios.

**Contrato:** `recordPrivacyConsent(version: string, expectedUid: string): Promise<void>` confirma la versión para la identidad que inició el intento. Los handlers de alta y Google reciben la versión elegida tras la confirmación; el inicio de sesión con contraseña conserva su firma.

- [x] Escribir pruebas focalizadas de los dos accesos de Google, casilla vacía por correo, cancelación, respuesta perdida, aviso que no abre, arranque con sesión existente y reinicio con identidad distinta. Probar que un evento temprano de Auth no abre los espacios ni desconecta el correo sin verificar antes de que termine el intento.
- [x] En Registro, pedir la casilla antes de llamar al alta. En las dos pantallas, envolver el inicio de Google con el aviso; devolver al proveedor el resultado de `signInWithCredential` para asociar el intento al UID que realmente devolvió Firebase.
- [x] En el proveedor, coordinar el intento y el observador de Auth. Persistir que hay un intento pendiente antes del alta o del intercambio con Google y asociarlo al UID en cuanto se conozca. En recuperación, permitir reintentar sin pedir otra autorización únicamente si la aceptación está vinculada al UID actual; si falta el vínculo, pedir confirmación. Al restaurar un UID distinto, no transferir el intento anterior.
- [x] Para correo, registrar el comprobante antes de finalizar el alta y enviar la verificación. Si el registro del comprobante falla, conservar la identidad y reintentar sobre ella. Si la política no se puede consultar, mostrar un error recuperable antes de proceder con el alta.
- [x] Ejecutar TypeScript, ESLint y las suites focalizadas. La suite completa de app pasó 1.418 pruebas con la configuración local de Jest para este worktree; el script estándar no detectó pruebas por la expansión de rutas en Windows.
- [ ] Comprobar los recorridos de correo y Google con datos sintéticos en el S23. Registrar la prueba física de Google por separado.

## Revisión para tienda

- [x] Actualizar el [registro de privacidad y tiendas](../../qa/2026-12-05-privacidad-y-tiendas.md) con el dato nuevo. El aviso usa `v1`; pasaron TypeScript, ESLint, 45 pruebas focalizadas, seis de Firebase y 214 de reglas. Metro exportó Android con una URL de QA y se verificaron los marcadores del bundle Hermes.
- [ ] Antes de declarar el requisito cubierto en Play Console, verificar la URL pública desde una sesión anónima y revisar el flujo en un Android con una compilación firmada autorizada.

Para el S23, la variante conectada a Firebase Emulator Suite puede usar una política sintética en `http://127.0.0.1:<puerto>/` por USB reverse. El servidor de esa página debe responder a `HEAD` y `GET` con `Content-Type: text/html`. La variante de tienda requiere `https://`; verificar `HEAD`, abrir la página final sin sesión y confirmar que el texto corresponde a la versión del aviso.
