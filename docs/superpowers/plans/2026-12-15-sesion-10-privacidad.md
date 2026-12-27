# Sesión 10 · Plan de implementación de privacidad y eliminación

> **Para agentes:** usa `superpowers:subagent-driven-development` o `superpowers:executing-plans` para ejecutar el plan por tarea. Marca las casillas al verificar cada paso.

**Objetivo:** ofrecer un borrado accesible y reanudable, con autoservicio web para cuentas ya vinculadas con Google.

**Arquitectura:** tres entregas comprobables: acceso Android al flujo existente, reanudación del trabajador y verificación de Google limitada al borrado. La web reutiliza el inventario y la aceptación transaccional; no abre una sesión de Firebase para la ruta de Google.

**Tecnologías:** Expo, React Native, TypeScript, Firebase Auth y Firestore, Cloud Functions Node 22, Google Identity Services, Jest.

**Diseño aprobado:** [Sesión 10 · Eliminación de cuenta y privacidad](../specs/2026-12-15-sesion-10-privacidad-design.md).

## Restricciones

- Datos ficticios, Firebase local y emulador Android o Chrome; el S23 no es necesario para esta sesión.
- El alcance se vuelve a comprobar al aceptar; se conservan UID existentes, importes, saldos e historial compartido. No fusionar, recrear ni migrar cuentas.
- Separar evidencia local de OAuth real. Sin cambios en producción, commits, integraciones ni publicación sin autorización específica. Conservar los cambios locales anteriores.
- Si la UI requiere un cambio visual significativo, mostrarlo primero en Chrome con datos ficticios.

## Casos de mayor riesgo

1. La sesión cambia mientras se abre el borrado desde recuperación: la pantalla no puede operar con la cuenta anterior (tarea 1).
2. Un trabajo anterior al cambio o interrumpido dentro de un Hogar conserva las mismas atribuciones desidentificadas y los importes al reanudarse (tarea 2).
3. Una identidad Google ausente, deshabilitada o revinculada no obtiene datos ni inicia el borrado aunque tenga el mismo correo (tarea 3).
4. Una confirmación cambia de identidad, repetición o alcance; solo la identidad vinculada a la vista previa puede aceptar, y si cambió el alcance se vuelve a revisar (tareas 3–4).
5. La respuesta de aceptación se pierde después de guardar el trabajo; el navegador recupera el estado con el comprobante sin reenviar a ciegas (tarea 4).

## Comandos compartidos

**Jest de componentes, en PowerShell, desde la raíz:**

```powershell
$env:NODE_ENV='test'
$config=node -e "const p=require('./jest.config').projects[1];p.testMatch=['**/src/**/*.test.tsx'];console.log(JSON.stringify(p))"
node node_modules/jest/bin/jest.js --config $config --runInBand --forceExit src/layout/index.test.tsx src/context/AuthContext/ src/features/account-deletion/
```

**Eliminación, consentimiento y Functions de Google en proyectos demo:**

```powershell
$env:JAVA_HOME="$HOME/.jdks/jdk-21.0.12+8"
$env:Path="$env:JAVA_HOME/bin;$env:Path"
$env:FUNCTIONS_DISCOVERY_TIMEOUT='40'
$env:GCLOUD_PROJECT='demo-easy-expenses-privacy-http'
$env:FUNCTIONS_EMULATOR_HOST='127.0.0.1:5001'
node node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --only 'auth,firestore,functions' --project demo-easy-expenses-privacy-http 'node --test functions/accountDeletion.emulator.test.js functions/privacyConsent.emulator.test.js'
```

Referencia previa: **16/16** en emuladores y **9/9** al seleccionar `src/layout/index.test.tsx` y `src/features/account-deletion/` en Jest. La advertencia de configuración de dos proyectos demo en el emulador no omitió casos.

### Task 1: Android · borrado desde recuperación

**Archivos:** `src/context/AuthContext/AuthContext.ts`, `src/context/AuthContext/AuthProvider.tsx`, `src/context/AuthContext/AuthProvider.test.tsx`, `src/layout/index.tsx`, `src/layout/index.test.tsx`.

**Interfaz:** exponer `privacyConsent.user` como `User` pendiente; RootLayout resuelve el usuario de la solicitud a partir de la sesión activa o, durante recuperación, de esa identidad pendiente. Mantener el modo `status` sin autenticación y el contrato vigente de `AccountDeletionScreen`.

- [ ] Añadir pruebas: recuperación sin `user` habilitado abre `request` para el UID pendiente, ocupado deshabilita la entrada, cancelar conserva la recuperación y cambiar la sesión invalida el diálogo anterior. Comprobar que no aparece el espacio ni se inicia el registro de consentimiento al abrir.
- [ ] Ejecutar Jest de componentes y confirmar el fallo específico de entrada o UID, sin fallos de configuración.
- [ ] Añadir la acción «Eliminar cuenta» con `AppButton` en la pantalla existente. Revalidar el UID con la sesión real al abrir y al cambiar la identidad; aplicar la limpieza del intento de consentimiento si la solicitud se acepta, respetando el ámbito de ese UID y el comprobante que ya conserva la app.
- [ ] Ejecutar Jest de componentes. En una variante Android de QA para AVD, provocar recuperación y comprobar abrir, cancelar y completar una solicitud ficticia. Probar el caso de alta por correo sin verificar y documentar el requisito real de reautenticación.

### Task 2: Firebase · reanudación de Hogares

**Archivos:** `functions/accountDeletionWorker.js`, `functions/accountDeletion.emulator.test.js`. Revisar `firestore.rules` y las funciones que escriben autoría o membresías; corregir solo las rutas que no respeten el bloqueo, con prueba de regresión.

**Interfaz:** se conserva `processAccountDeletion(db, auth, uid, { resumeReview })`. El documento `accountDeletions/{uid}` puede incluir `lastScrubbedHouseholdId: string` mientras se está procesando. Un trabajo sin campo comienza desde el primer Hogar.

- [ ] Añadir al test del trabajador más de una página de Hogares y más de 100 documentos coincidentes en uno, incluyendo una membresía antigua sin índice. Provocar fallo después de persistir el avance y durante un Hogar; comprobar que los Hogares terminados no se vuelven a procesar y que los importes, alias por Hogar y comprobante son correctos. Verificar que una identidad bloqueada no puede reaparecer en las rutas que escriben esos campos.
- [ ] Ejecutar el comando de emuladores y confirmar que la prueba falla sin avance persistido.
- [ ] Paginar `spaces` de tipo `household` por `FieldPath.documentId()` y usar `startAfter(lastScrubbedHouseholdId)`. Actualizar el campo solo al finalizar todas las operaciones de ese Hogar y si el trabajo sigue bajo el mismo `runId`. Conservar el `aliasSalt`, la eliminación final de Auth y el comportamiento reanudable de invitaciones y documentos ya saneados. No exigir que siga existiendo el documento que sirvió de cursor.
- [ ] Ejecutar el comando de emuladores; registrar tamaño y duración. Si se modifican reglas, ejecutar `npm run test:rules` con los puertos libres.

### Task 3: Firebase · prueba de Google acotada al borrado

**Archivos:** `functions/accountDeletionGoogle.js`, `functions/accountDeletionGoogle.emulator.test.js`, `functions/accountDeletion.js`, `functions/index.js`, `functions/package.json` y `functions/package-lock.json`; `firestore.rules` solo si hay que reforzar la denegación de acceso al almacenamiento interno.

**Interfaz:** callable `manageGoogleAccountDeletion`. Acciones: `beginPreview` → `{ nonce }`; `preview` con `{ nonce, credential }` → vista previa existente con `{ receipt, confirmation, googlePreviewId }`; `beginConfirmation` con `{ googlePreviewId }` → `{ nonce }`; `request` con `{ googlePreviewId, nonce, credential, confirmation, receipt }` → `{ status }`. El `googlePreviewId` es opaco; el UID se guarda solo en el servidor. Reutilizar `acceptDeletion(db, uid, data, authTime)` y el contrato de estado del comprobante.

- [ ] Escribir pruebas del callable con verificación de identidad inyectada en proceso y Auth/Firestore locales. Probar `sub` vinculado, desconocido, deshabilitado y revinculado; correo coincidente con otro proveedor; segunda credencial de otra cuenta; audiencia, vigencia, propósito y nonce incorrectos; consumo concurrente y caducidad; cambio de inventario antes de aceptar. Afirmar que no se crea ningún UID ni trabajo en los casos rechazados. Mantener el sustituto del verificador fuera de cualquier callable desplegable.
- [ ] Agregar el archivo nuevo al comando de emuladores y confirmar el fallo por ausencia del flujo, manteniendo aprobadas las pruebas anteriores.
- [ ] Verificar credenciales en el servidor con una dependencia directa de `google-auth-library` y un ID de cliente web configurado allí. Resolver `google.com` y `sub` mediante Firebase Admin, denegar si no hay una vinculación vigente y exigir que al confirmar sigan coincidiendo el proveedor y UID. Usar desafío de corta duración y consumo transaccional de una sola vez, ligado a su propósito y, al confirmar, a la vista previa. Antes de la aceptación comprobar además el `confirmation` y comprobante de la vista previa. No devolver el UID ni emitir una sesión de Firebase; no registrar credenciales.
- [ ] Ejecutar emuladores incluyendo `accountDeletionGoogle.emulator.test.js`. Verificar denegación por defecto para desafíos y vistas previas privadas, y documentar configuración, caducidad y protección contra solicitudes abusivas antes de exponer el endpoint.

### Task 4: Web · autoservicio y recuperación del comprobante

**Archivos:** `web/account-deletion/index.mjs`, `web/account-deletion/index.html`, `web/account-deletion/config.example.json`. Añadir una prueba del flujo donde encaje con la estructura de pruebas web existente o en un módulo web que pueda verificarse con `node --test`.

**Interfaz:** consumir las cuatro acciones Google de la tarea 3. Mantener acciones de correo y estado en `manageAccountDeletion`. `googleClientId` es configuración pública de la página; debe coincidir con la audiencia configurada en Functions.

- [ ] Escribir casos de navegador con credenciales y respuestas simuladas: vista previa para cuenta vinculada, error no revelador para cuenta desconocida, cancelación, confirmación con otra cuenta, inventario cambiado y respuesta perdida después de guardar. Validar estado anónimo después de recargar y comportamiento por contraseña sin Google configurado.
- [ ] Ejecutar el flujo de prueba y confirmar que el comportamiento actual usa `signInWithPopup` para Google y no cumple las aserciones nuevas.
- [ ] Sustituir el acceso Google y su reautenticación por Google Identity Services con el desafío de cada etapa; no cambiar los formularios de contraseña. Compartir renderizado, confirmación y seguimiento entre ambos recorridos. Guardar el comprobante antes de enviar y consultar el estado anónimo si la respuesta se pierde. Si falta la configuración Google, no ofrecer un botón que falle; mantener acceso al soporte y al estado.
- [ ] Verificar sintaxis con `node --check web/account-deletion/index.mjs` y ejecutar Chrome con configuración demo. Cuando exista un entorno autorizado, repetir con OAuth real y verificar que el inventario de Auth no cambia al intentar con una identidad no vinculada.

### Task 5: Cierre y documentación

**Archivos:** `docs/qa/2026-12-05-privacidad-y-tiendas.md`, `docs/qa/2026-12-12-road-to-prod-android.md`.

- [ ] Ejecutar TypeScript, ESLint, Jest de componentes y las pruebas de Functions indicadas. Anotar qué se comprobó en AVD, Chrome local, emuladores y OAuth real por separado.
- [ ] Documentar tratamiento de Hogar y textos libres, atención de soporte sin verificación aprobada, decisión de retención del comprobante como condición para producción, operación de reanudación y protección frente a restauraciones. Contrastar requisitos oficiales de URL de eliminación, Data Safety y declaración financiera; cotejar con el AAB al llegar a la sesión 11.
- [ ] Revisar el diff y ejecutar `git diff --check`. La sesión queda abierta si falta demostrar OAuth real o si sigue sin cerrarse un requisito operativo del diseño.
