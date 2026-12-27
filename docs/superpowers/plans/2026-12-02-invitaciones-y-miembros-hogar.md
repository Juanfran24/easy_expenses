# Plan de implementación: invitaciones y miembros de Hogar

> **Para agentes:** usar `superpowers:subagent-driven-development` o `superpowers:executing-plans`. Marcar cada paso cuando esté verificado.

**Objetivo:** incorporar miembros por código y permitir que el propietario administre su acceso desde Configuración.

**Arquitectura:** el callable existente amplía su contrato con transacciones de invitación y gestión. El cliente usa React Query para las listas y observa la membresía activa en la raíz autenticada, de forma que una baja alcance también a pantallas de detalle abiertas.

**Stack:** Firebase Functions v2, Admin SDK, Firestore, React Native, TypeScript, React Query y Zod.

**Especificación:** [Invitaciones y miembros de Hogar](../specs/2026-12-02-invitaciones-y-miembros-hogar-design.md).

## Restricciones globales

- Solo Hogar. Los códigos son credenciales al portador, de un solo uso y con vencimiento de siete días según el servidor. El propietario nuevo puede administrar las invitaciones pendientes.
- La app no guarda códigos en React Query; el servidor guarda solo su hash. Ninguna alta, baja o actualización de rol deja `members` y `spaceRefs` desincronizados. No se escriben datos financieros.
- Conservar la transferencia, la salida voluntaria, los IDs existentes y el uso offline si no hay una denegación observada. Una denegación se resuelve con evidencia del servidor.
- Probar con datos sintéticos y sin publicar ramas ni desplegar. La creación de Hogar desde la app sigue pendiente; para estas pruebas se prepara un Hogar sintético con su propietario e índice iniciales.
- Trabajar en un candidato aislado desde `6c2fffa`. Incorporar el arreglo de reloj `2e30670`: `git diff 57512a2 origin/DEV` confirmó que ese es el único cambio de árbol del PR integrado respecto a la base de Espacios. Conservar el índice y los archivos locales del workspace original.

## Puntos de revisión

- Respuesta de aceptación perdida, seguida de cambio de rol o baja: el reintento conserva el rol vigente y no vuelve a conceder acceso (tarea 1).
- Transferencia con un código vigente: el nuevo propietario lista y revoca; el previo pierde los controles de inmediato en el servidor (tareas 1 y 2).
- Confirmación antes de un retiro y posterior reingreso del mismo UID: rechazar el comando anterior, incluso si el rol coincide (tarea 2).
- Evento offline o tardío de otra cuenta: no confirma la baja ni toca el nuevo espacio o sesión (tarea 3).
- Baja con una pantalla de detalle abierta: oculta y desmonta el contenido, limpia solo ese espacio y vuelve a Personal tras la confirmación (tarea 3).

## Task 1: Invitaciones en el callable

**Archivos:** crear `functions/householdInvites.js` y `functions/householdInvites.test.js`; modificar `functions/householdMembership.js` y `firestore.rules`; crear `test/firestore-rules/householdAccess.test.ts`.

**Interfaz.** Ampliar `manageHousehold(db, uid, input)` sin renombrar el callable. `createInvite({spaceId, role}) → {kind:"invite-created", inviteId, code, expiresAt}`; `listInvites({spaceId}) → {kind:"invites", invites:[{inviteId, role, expiresAt}]}`; `revokeInvite({spaceId, inviteId}) → {kind:"invite-revoked"}`; `acceptInvite({code}) → {kind:"joined"|"already-member", spaceId, role}`. Cada nombre de operación es el campo `action`; `expiresAt` viaja como milisegundos UTC. El rol de invitación acepta `editor|viewer`, y el resultado del canje devuelve el rol vigente (`owner|editor|viewer`). La identidad y el nombre salen de Firebase Auth; usar «Miembro de Hogar» si el perfil no tiene nombre. No devolver correo.

- [ ] Escribir pruebas del callable y transacciones: 7 días exactos, código de 32 caracteres Base64URL, sin texto del código en documentos o auditoría; dueño frente a editor/lector/no miembro; Personal y grupo rechazados; un único UID gana en `Promise.allSettled` y existe en ambos documentos; el perdedor no tiene ninguno. Cubrir caducidad en el límite, revocación concurrente, revocación repetida, código de otro Hogar, transferencia y reintento del ganador tras cambio de rol, tras baja y tras vencimiento. Un miembro ya activo no consume un código pendiente.
- [ ] Ejecutar el comando de Functions al pie y ver que falla por operaciones ausentes. Añadir pruebas de reglas: un cliente autenticado, incluido el propietario, no puede leer/listar/escribir `spaceInvites` ni `spaces/{spaceId}/membershipAudit`; permisos existentes de alta inicial siguen vigentes.
- [ ] Implementar con `randomBytes(24)` y SHA-256; usar el hash como ID interno. Leer el Hogar y la pareja miembro/índice del propietario en la misma transacción que valida la operación. Guardar estado, consumidor y vencimiento para resolver reintentos. Escribir alta, consumo y auditoría en la misma transacción. Comparar vencimiento con reloj de servidor en cada intento de transacción (se puede inyectar un reloj en pruebas). Para revocación contra aceptación, aceptar solo si aún está pendiente y comprobar el resultado durable; una revocación repetida del mismo código ya revocado devuelve el mismo éxito. Limitar listado a pendientes vigentes del Hogar; no devolver el código. Restringir las dos rutas de Firestore al servidor.
- [ ] Repetir Functions y reglas; comprobar que cada perdedor deja el estado consistente. Revisar y preparar un commit temático con estos archivos cuando esté autorizado.

## Task 2: Listado, cambio de rol y retiro

**Archivos:** crear `functions/householdMembers.js` y `functions/householdMembers.test.js`; modificar `functions/householdMembership.js` y `test/firestore-rules/householdAccess.test.ts`.

**Interfaz.** `listMembers({spaceId}) → {kind:"members", members:[{uid,name,role,joinedAt,version}]}`; `joinedAt` y `version` se serializan como `{seconds,nanoseconds}`. `changeRole({spaceId, memberUid, expected:{role,joinedAt,version}, role}) → {kind:"role-changed"}`; `removeMember({spaceId, memberUid, expected:{role,joinedAt,version}}) → {kind:"member-removed"}`. `expected.role` y el rol nuevo aceptan `editor|viewer`. Reutilizar las comprobaciones transaccionales de Hogar y del actor de la tarea 1; conservar el contrato de `preview`, `transfer` y `leave`.

- [ ] Escribir pruebas: miembros activos listan nombres y roles, un tercero no lista; no se puede retirar al propietario ni asignar `owner`. Tras un cambio, ambos documentos dicen `viewer`, `joinedAt` y `invitedBy` no cambian; tras retiro, ninguno existe e historial/Personal permanecen. Carrera transferencia/retiro: el propietario nuevo conserva sus dos documentos. Una confirmación anterior al cambio de rol o al reingreso del mismo UID falla sin escrituras.
- [ ] Ejecutar Functions y observar el fallo por acción ausente. Extender reglas: tras cambio de rol, el lector conserva lectura pero pierde escritura; tras baja no puede leer el Hogar ni sus recursos aunque conozca los IDs.
- [ ] Implementar lista para miembros y mutaciones solo para propietario. Comparar rol, `joinedAt` y `version` (`DocumentSnapshot.updateTime`), sin redondear a milisegundos: un cambio de rol de ida y vuelta también invalida la confirmación. Escribir las mutaciones y su auditoría en la misma transacción; una pareja ausente o desincronizada devuelve `failed-precondition`. Refrescar la lista ante confirmación vencida. Registrar también las transferencias y salidas exitosas, sin cambiar sus respuestas.
- [ ] Repetir Functions y reglas, incluyendo todos los casos de transferencia anteriores. Revisar y preparar un commit temático cuando esté autorizado.

## Task 3: Reconciliación de la sesión autenticada

**Archivos:** modificar `src/layout/index.tsx`, `src/features/spaces/hooks/useUserSpaces.ts`, `src/data/firebase/repositories/spacesRepository.ts` y `src/features/spaces/hooks/useActiveSpace.test.tsx`; crear `src/features/spaces/hooks/useActiveHouseholdAccess.ts` y su `.test.tsx`.

**Interfaz.** `observeSpaceMembership(uid, spaceId, onServerRole, onError): () => void` usa `onSnapshot` e ignora datos de caché. `readSpaceMembershipFromServer(uid, spaceId): Promise<SpaceRole | null>` distingue ausencia de denegación y de red. `rememberHouseholdRejoin(user, spaceId): void` elimina el marcador de salida. `useActiveHouseholdAccess(user)` devuelve el estado de acceso activo y una acción de reintento para la raíz.

- [ ] Probar que un evento confirmado `editor→viewer` cambia permisos sin navegar; ni un snapshot de caché ni un refetch tardío del índice revierten el rol. Una denegación oculta la ruta de detalle y sus params; una lectura del índice propio sin documento confirma la baja, lleva a Personal y elimina consultas `["space", spaceId]`. Si la red falla tras la denegación, los datos no reaparecen; reconectar o reintentar solo reabre tras verificar la membresía y el índice concordantes desde servidor. Un evento tardío tras cambio de espacio o sesión no toca la nueva selección. Un índice viejo no hace fallar toda la lista cuando se confirma que esa entrada ya no existe.
- [ ] Ejecutar Jest focal y comprobar que la protección y reconciliación faltan.
- [ ] Montar el observador una vez en la rama autenticada de `RootLayout`; proteger el `RootStack` completo ante denegación para descartar rutas y parámetros anteriores. Antes de limpiar datos, cancelar lecturas pendientes del espacio y la lista. Conservar el bloqueo por usuario y espacio hasta confirmar baja o recuperación; reutilizar la exclusión de salida para evitar que reaparezca un índice obsoleto. Si la condición no se confirma, ofrecer reintento desde la presentación existente. No tratar un error de red inicial como baja. Al resolver índices, confirmar ausencias individualmente al recibir `permission-denied` para que un Hogar retirado no impida abrir Personal.
- [ ] Ejecutar Jest focal y typecheck; verificar que Reportes conserva su contrato de reconfirmación. Revisar y preparar un commit temático cuando esté autorizado.

## Task 4: Configuración y verificación integrada

**Archivos:** modificar `src/data/firebase/repositories/householdMembershipRepository.ts`, `src/data/firebase/queries/queryKeys.ts`, `src/screens/Configuration/index.tsx` e `index.test.tsx`; crear `src/screens/Configuration/JoinHousehold.tsx` y `HouseholdMembers.tsx`.

**Interfaz.** Ampliar petición/respuesta del repositorio con las tareas 1 y 2; validar datos del callable con Zod. Usar claves por `uid` y `spaceId` para miembros e invitaciones, bajo `["space", spaceId]`. `JoinHousehold({user})` funciona desde Personal; `HouseholdMembers({user,entry})` utiliza el rol confirmado del Hogar activo.

- [ ] Probar Configuración desde Personal: aceptar código válido con espacios exteriores, recuperar la respuesta por reintento, limpiar el marcador y refrescar el selector sin cambiar el espacio actual. Cubrir un código inválido o vencido y una sesión sustituida antes de recibir respuesta. Probar lista de roles, creación y compartir código, revocación, confirmaciones que muestran nombre y cambio, y ausencia de controles de gestión para Editor/Lector. Conservar las pruebas de salida y transferencia.
- [ ] Ejecutar Jest contra Configuración y comprobar que faltan las acciones.
- [ ] Implementar el flujo con `TextField`, `AppButton`, `Typography` y `Share.share`; mantener el código en estado de pantalla durante la interacción. Para aceptar, invocar el callable desde el evento sin guardar el código como variable de una mutación de React Query. Una sesión distinta invalida una respuesta pendiente. Limpiar el marcador e invalidar espacios tras `joined` o `already-member`. Refrescar listas tras mutaciones y tras una confirmación vencida; no exponer la lista de invitaciones si el rol cambia.
- [ ] Ejecutar typecheck, lint, Jest completo, Functions, reglas y revisión de diff. Validar los flujos con dos sesiones sobre el mismo Hogar sintético (canje, rol y baja con una pantalla abierta). Registrar Android e iOS por separado y marcar lo que no se haya ejecutado. Revisar y preparar un commit temático cuando esté autorizado.

## Comandos de verificación

Con Node 22, JDK 21 y dependencias instaladas en la raíz y `functions/`:

```powershell
$env:FUNCTIONS_DISCOVERY_TIMEOUT = '40'
npx.cmd firebase emulators:exec --only auth,firestore,functions --project demo-easy-expenses-household "npm --prefix functions test"
npx.cmd firebase emulators:exec --only firestore --project easy-expenses-rules-test "node node_modules/jest/bin/jest.js --config jest.rules.config.js --runInBand --forceExit"
npm.cmd run test:ci -- --runInBand --runTestsByPath src/features/spaces/hooks/useActiveHouseholdAccess.test.tsx src/features/spaces/hooks/useActiveSpace.test.tsx src/screens/Configuration/index.test.tsx
npm.cmd run typecheck
npm.cmd run lint:ci
npm.cmd run test:ci -- --runInBand
git diff --check
```

Cada comando debe terminar con código 0; en la primera ejecución de un caso nuevo, comprobar antes que falla por la función o comportamiento que falta. Si hay un fallo previo al cambio, reproducirlo en el mismo árbol base y reportarlo por separado.
