# Variables de entorno y entornos

Documento operativo de **S-00.5**. Complementa a [`docs/adr/`](adr/) (decisiones)
sin ser una ADR: aquí se documenta el estado actual verificado del repositorio,
no una elección de arquitectura.

## 1. `.env` fuera de git — verificado

- [`.gitignore`](../.gitignore) línea 33 excluye `.env`.
- `git ls-files | grep -i "\.env"` no devuelve ningún resultado: **`.env` nunca ha
  estado versionado** en este repositorio.
- `git check-ignore -v .env` confirma que la regla activa es esa línea del
  `.gitignore`.
- No existe `.env.example` ni plantilla equivalente hoy. Sección 2 de este
  documento cumple esa función mientras no se cree un archivo `.env.example.`

**Pendiente identificado, no bloqueante**: sin `.env.example`, cualquiera que
clone el repo no tiene forma de saber qué variables necesita hasta que la app
falla en runtime con `undefined`. Se puede resolver en cualquier sesión futura
que toque `src/config/config.ts` o `app.config.ts`; no se crea aquí para no
inventar alcance fuera de "documentar", pero queda anotado para quien lo
retome.

## 2. Variables de entorno vigentes

Todas usan el prefijo `EXPO_PUBLIC_`, que Expo inyecta en el bundle de cliente en
build time (documentado por Expo: cualquier variable con ese prefijo **no es
secreta en el sentido de "oculta del cliente"** — viaja dentro del bundle. Lo que
protege los datos de Firebase no son estas variables, son las Firestore Security
Rules, que es exactamente el motivo de ser de PR-03).

| Variable | Consumida en | Propósito |
| --- | --- | --- |
| `EXPO_PUBLIC_API_KEY` | [`src/config/config.ts`](../src/config/config.ts) → [`src/database/index.ts`](../src/database/index.ts) | `apiKey` de la config de Firebase (`initializeApp`) |
| `EXPO_PUBLIC_AUTH_DOMAIN` | ídem | `authDomain` de Firebase Auth |
| `EXPO_PUBLIC_PROJECT_ID` | ídem | `projectId` de Firebase (determina el proyecto real al que se conecta la app) |
| `EXPO_PUBLIC_STORAGE_BUCKET` | ídem | `storageBucket` de Firebase (no hay Storage en uso activo hoy en el código auditado, pero forma parte de la config estándar del SDK) |
| `EXPO_PUBLIC_MESSAGING_SENDER_ID` | ídem | `messagingSenderId` de Firebase |
| `EXPO_PUBLIC_APP_ID` | ídem | `appId` de Firebase |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID` | [`src/hooks/useGoogleAuth.tsx`](../src/hooks/useGoogleAuth.tsx) | Client ID de Google OAuth para Android |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB` | ídem (línea comentada, `clientId` no se pasa hoy) | Client ID de Google OAuth web — **declarado pero no usado activamente**: el login de Google está oculto de todas formas (`handleGoogleLogin` vacío, ver plan §5 y sesión S-02.3/U-02.1), consistente con que esta variable exista sin consumirse de verdad todavía |
| `EXPO_PUBLIC_BANK_ALERT_QA` | [`src/features/bank-alerts/PendingAlertsEntry.tsx`](../src/features/bank-alerts/PendingAlertsEntry.tsx) | **Solo QA.** Con `true` (valor exacto), Movimientos en Personal (Android) muestra «Importar alerta» (pegar texto) y «Simular alerta detectada» (guarda un borrador ficticio fijo y publica el aviso). Para los usuarios la detección de alertas bancarias es automática: **nunca debe definirse en builds de producción** ni en `.env` compartidos; sin ella, Movimientos solo muestra «Por revisar (n)» cuando hay borradores |
| `EXPO_PUBLIC_BANK_ALERTS_SMS` | [`app.config.ts`](../app.config.ts), [`plugins/withBankAlertSms.js`](../plugins/withBankAlertSms.js) | Interruptor de compilación del canal SMS. Con `true` (valor exacto) **al ejecutar prebuild**, el manifiesto declara `RECEIVE_SMS` y el receptor, y la app ofrece «SMS del banco». Sin ella no se declaran, y un prebuild sin la variable retira lo que añadió uno anterior. No definirla en builds para Google Play hasta que Google apruebe el uso del permiso |

**Hallazgo menor, documentado y no corregido en esta sesión** (aparece también en
`ADR-0001`, consecuencias): [`src/config/config.ts`](../src/config/config.ts)
declara un *fallback* a `Constants.expoConfig?.extra?.EXPO_PUBLIC_*` para cada
variable, pero [`app.config.ts`](../app.config.ts) no declara ninguna de esas
claves dentro de `extra` (solo `extra.eas.projectId`). Ese fallback es código
muerto hoy: nunca se alcanza porque `process.env.EXPO_PUBLIC_*` siempre gana si
existe, y si no existe, `Constants.expoConfig.extra` tampoco lo tiene. No bloquea
nada — `EXPO_PUBLIC_*` vía `.env` es el mecanismo real y documentado de Expo—,
pero es candidato de limpieza (borrar el fallback o poblar `extra` de verdad)
para quien toque ese archivo por otro motivo.

## 3. Entornos: dev / staging / prod

**Estado verificado en S-03.3 (2026-08-12): tres entornos existen, PR-03 está
cerrado.** Producción sigue siendo el único proyecto que la app real usa; hay
un camino local aislado (emulador) y ahora también un proyecto de staging
real con las reglas del repo desplegadas.

- Un único `.env` local apunta por defecto al proyecto real (`PROJECT_ID`).
  No hay `.env.development`/`.env.staging`/`.env.production` ni lógica en
  `app.config.ts` que elija configuración según variante de build
  (`EAS_BUILD_PROFILE` o similar) — la app nunca apunta a staging
  automáticamente; para probar contra staging, un desarrollador tendría que
  poner manualmente el `PROJECT_ID`/`API_KEY`/etc. de `easy-expenses-staging`
  en su `.env` local (no hay atajo todavía, y no es necesario mientras
  staging no tenga tráfico de cliente real, ver `docs/qa/APP_CHECK_ENFORCEMENT.md`).
- `src/database/index.ts` llama a `connectAuthEmulator`/
  `connectFirestoreEmulator` **solo si** `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true`
  está en `.env`. Sin esa variable (el caso por defecto), la app habla con
  el proyecto que tenga configurado en `.env` — real o staging, según qué
  credenciales se hayan puesto ahí.
- `firebase.json` + `.firebaserc` versionan `firestore.rules` y
  `firestore.indexes.json`, con dos alias: `default` (`easy-expenses-api`,
  producción) y `staging` (`easy-expenses-staging`, creado en S-03.3).
  **Solo se ha desplegado a `staging`** — producción sigue sin reglas
  versionadas desplegadas desde este repo, sin autorización explícita.

Mapa de responsabilidad por sesión, para que quede trazable desde este
documento:

| Entorno | Estado hoy | Sesión |
| --- | --- | --- |
| **Local / dev** | `npm run emulators` levanta Firestore+Auth emulados con las reglas del repo; la app se conecta si `.env` lo pide (sección 5) | **S-03.1** ✅ |
| **Staging** (`easy-expenses-staging`) | Proyecto real creado, Firestore Native en `nam5` (misma región que prod), `firestore.rules`/`firestore.indexes.json` del repo desplegados, Authentication con Email/Password habilitado, App Check para Firestore en modo monitor (`Unenforced`) | **S-03.3** ✅ — verificado con una prueba en vivo (dos usuarios reales, ver ficha de sesión) |
| **Producción** (`easy-expenses-api`) | Único proyecto que la app real usa. Reglas reales desplegadas ahí son **desconocidas desde este repo** — nunca se ha corrido `firebase deploy --project default` | Sigue sin tocarse; **no se toca sin autorización explícita** (prohibición permanente del §2 del plan / §4 de este documento) |

**Riesgo que sigue igual**: el emulador (y ahora staging) son opt-in por
configuración manual, no el default. Si alguien no cambia su `.env` local,
sigue hablando con producción sin ningún aviso en la app. Candidato de mejora
para una sesión futura (no bloqueante): un indicador visual en dev de contra
qué proyecto está hablando la app.

**Reglas v1 completas desde S-03.2**: `firestore.rules` exige que
`request.auth.uid` sea el dueño del documento (no solo que haya sesión),
valida forma/tipos exactos por colección y monto positivo, y protege
`userId`/`createdAt` (y `type` en categorías) contra modificación en updates.
27 pruebas en `test/firestore-rules/rules.test.ts` (`npm run test:rules`)
contra el emulador. **S-03.3 además lo verificó contra el proyecto de
staging real**, con dos usuarios de Firebase Auth reales: un usuario no pudo
leer, actualizar ni borrar la transacción del otro (`permission-denied` real
del servidor), y los datos/usuarios de prueba se limpiaron después.

## 4. Cómo configurar el entorno local hoy

1. Crear `.env` en la raíz del repo (no versionado) con las ocho variables de la
   tabla de la sección 2.
2. Los valores reales de Firebase se obtienen de la consola del proyecto
   configurado — fuera del alcance de este documento, que no expone secretos.
3. `npx expo start` (o `npm run start:clear` tras cambios de config nativa)
   levanta el bundler; Expo inyecta las variables `EXPO_PUBLIC_*` del `.env` en
   build time.
4. Para desarrollar contra el emulador en vez del proyecto real, ver sección 5.

## 5. Firebase Emulator Suite (S-03.1)

Requiere **JDK 21 o superior** (el emulador de Firestore de `firebase-tools`
dejó de soportar Java 8). Verificado en esta máquina de desarrollo:

1. **Arrancar el emulador**: `npm run emulators` (envuelve
   `firebase emulators:start --only auth,firestore` vía
   [`scripts/emulators.js`](../scripts/emulators.js)). Si no hay un JDK 21+ en
   el `PATH` del sistema, el script busca uno portable en
   `~/.jdks/jdk-21.0.12+8/bin` (instalado fuera del repo, no versionado, para
   no pisar el `JAVA_HOME` global de la máquina) y lo antepone al `PATH` solo
   para ese proceso. En otra máquina sin ese JDK portable, instalar JDK 21+
   (p. ej. Temurin) y asegurarse de que `java -version` reporte 21+.
2. Confirmación de que levantó bien: el log debe mostrar
   `All emulators ready!` y una tabla con Authentication en `127.0.0.1:9099` y
   Firestore en `127.0.0.1:8080`. UI del emulador en `http://127.0.0.1:4000/`.
3. **Apuntar la app al emulador**: añadir a `.env` local
   ```
   EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true
   EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=localhost
   ```
   `localhost` sirve para web y iOS Simulator. Para el emulador de Android
   (AVD) usar `10.0.2.2`; para un dispositivo físico, la IP LAN de la máquina
   que corre `npm run emulators` (mismo Wi-Fi). Sin esta variable la app
   ignora el emulador aunque esté corriendo.
4. Reiniciar Metro tras cambiar `.env` (Expo solo lee `.env` al arrancar).
5. El emulador de Firestore no persiste datos entre reinicios salvo que se use
   `--export-on-exit`/`--import` (no configurado todavía; cada sesión local
   arranca con datos vacíos).

## 6. Scripts de migración (Admin SDK, S-05.1)

`scripts/migration/` es la única parte del repo que usa **Firebase Admin
SDK** en vez del SDK cliente ([[0007-admin-sdk-y-migrationruns-para-migracion]]):
necesita leer las colecciones legado de *todos* los usuarios a la vez
(`transactions`/`payments`/`categories` completas), algo que el SDK cliente
no puede hacer porque las Security Rules limitan cada usuario a sus propios
documentos. Vive fuera de `src/` a propósito — Admin SDK usa APIs de Node
que no existen en Hermes/React Native, y nada bajo `src/` lo importa.

- **Contra el emulador**: con `npm run emulators` corriendo en otra
  terminal, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:dry-run`.
  No hace falta ninguna credencial: el Admin SDK detecta la variable y
  enruta al emulador sin pedir un token real.
  **Cuidado con el projectId** (hallazgo real de S-09.4, siembrando el
  usuario de `scripts/seedV2Demo.ts`): sin `GCLOUD_PROJECT`, `adminApp.ts`
  usa `"easy-expenses-migration-test"` como default — pero el emulador corre
  en `singleProjectMode` (`firebase.json`) configurado para
  `easy-expenses-api` (el `EXPO_PUBLIC_PROJECT_ID` real de `.env`), y trata
  cualquier otro projectId como un espacio de datos **distinto**. Escribir
  sin `GCLOUD_PROJECT=easy-expenses-api` deja los documentos en un proyecto
  que la app real nunca lee — no es un error visible en el script (reporta
  éxito), solo se nota al intentar usar esos datos desde la app ("Usuario no
  encontrado" pese a que el script dijo que lo creó). Para cualquier script
  cuyo dato deba ser visible desde la app corriendo contra el emulador,
  exportar `GCLOUD_PROJECT=easy-expenses-api` explícitamente.
  `npm run test:migration`
  hace esto mismo de forma automática (levanta el emulador, siembra
  fixtures, corre las pruebas, lo apaga) — no requiere pasos manuales.
- **Contra staging o producción**: hace falta un *service account* con
  acceso al proyecto (Firebase Console → Configuración del proyecto →
  Cuentas de servicio → Generar nueva clave privada). Guardar el JSON
  **fuera del repo** (o en una ruta ya cubierta por `.gitignore`, ver
  `*serviceAccountKey*.json`) y exportar:
  ```
  GOOGLE_APPLICATION_CREDENTIALS=/ruta/al/service-account.json
  MIGRATION_PROJECT_ID=easy-expenses-staging
  npm run migration:dry-run
  ```
  Sin `GOOGLE_APPLICATION_CREDENTIALS` el script se niega a correr fuera
  del emulador — no hay forma de que use accidentalmente las credenciales
  del `.env` de la app (que hoy apunta a producción, `easy-expenses-api`;
  ver sección 3).
- El dry-run (`mode: "dry-run"`) nunca escribe en Firestore — ni a las
  colecciones legado, ni al árbol v2, ni a `migrationRuns`. El informe
  completo se guarda como JSON local en `migration-reports/` (ignorado por
  git) y un resumen se imprime en consola.

**`npm run migration:categories`** (S-05.2, [[0008-space-category-y-alcance-aditivo-de-migracion]]) migra categorías legado a `spaces/{spaceId}/categories`. Por defecto corre en **preview** (mismo espíritu que el dry-run: calcula todo, no escribe nada); pasar `-- --apply` escribe de verdad:
```
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:categories            # preview
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:categories -- --apply # escribe
```
Contra staging/producción, mismas variables que `migration:dry-run` (`GOOGLE_APPLICATION_CREDENTIALS` + `MIGRATION_PROJECT_ID`). Es idempotente (una categoría ya migrada, identificada por `legacyId`, se omite en corridas siguientes) y **aditivo únicamente**: nunca edita un documento `transactions`/`payments` existente, solo crea categorías v2 nuevas. Con `--apply`, además persiste su propio `MigrationRun` en `migrationRuns/{runId}` (primer script del repo que escribe ahí de verdad).

**`npm run migration:transactions`** (S-05.3, [[0009-migracion-de-transacciones-schema-y-alcance]]) migra `transactions` legado a `spaces/{spaceId}/transactions`. **Depende de que `migration:categories -- --apply` ya haya corrido contra el mismo proyecto**: resuelve cada categoría legado contra las categorías v2 ya migradas, no contra el catálogo legado — si no corrió, todo queda en `unresolvedCategory` (no falla, no migra a medias). Mismo patrón preview/apply:
```
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:transactions            # preview
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:transactions -- --apply # escribe
```
Idempotente por `legacyId`. Solo migra `transactions` — `payments` → `Bill`/`BillOccurrence` es `migration:payments`, S-06.2. Una transacción cuya categoría no se puede resolver, cuyo `userId`/`type`/`date`/`amount` sea inválido, o cuyo dueño no tenga espacio personal, no se migra: queda reportada como hallazgo (`migration-reports/`) y solo en v1 hasta resolverse a mano.

**Acotar cualquiera de los tres scripts de arriba (`migration:dry-run`/`migration:categories`/`migration:transactions`) a un solo usuario** (S-05.8a, plan §12.3 paso 5: "migrar un usuario interno"): añadir `-- --uid=<uid>` (junto a `--apply` si corresponde). Sin `--uid`, corren sobre todos los usuarios legado, comportamiento sin cambios:
```
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:transactions -- --apply --uid=abc123
```

**`npm run migration:export-backup`** (S-05.8a, plan §12.3 paso 4: "exportar respaldo antes de cualquier escritura real"). Solo lectura, cero escrituras — a diferencia del dry-run (que reporta conteos/hallazgos), esto vuelca los documentos legado **completos** (`transactions`/`payments`/`categories`, o acotado con `-- --uid=<uid>`) a un JSON en `migration-reports/` (gitignorado), la fotografía de restauración manual antes de cualquier cutover real:
```
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:export-backup -- --uid=abc123
```

En PowerShell, invocar el script directamente si npm absorbe `--uid`; sin ese argumento el script genera un respaldo global. El filtro acota el JSON, no la lectura de las colecciones. Verificar el `uid` del encabezado y el `userId` de los documentos antes de aceptar el respaldo.

```powershell
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:GCLOUD_PROJECT = "demo-easy-expenses-rc0"
node node_modules/tsx/dist/cli.mjs scripts/migration/exportBackup.ts '--uid=abc123'
```

**`npm run migration:set-cutover-flag -- --uid=<uid> --version=<1|2>`** (S-05.8a, plan §12.3 pasos 6/8). En la candidata v2, el arranque consulta `cutoverFlags/{uid}` en el servidor. Un marcador `schemaVersion: 1` detiene la preparación del espacio y muestra el aviso de versión anterior; no abre las pantallas v1 ni restaura su historial. Sin marcador o con versión 2, se prepara Personal sin migrar el legado. Cambiar un marcador existente es una operación de Admin SDK. **Para un proyecto real se requiere autorización, respaldo y conciliación previa.**

**`npm run seed:v2-demo`** (S-09.4, [scripts/seedV2Demo.ts](../scripts/seedV2Demo.ts)) — a diferencia de los scripts de arriba (migran datos legado reales), este **crea un usuario y un espacio v2 completos desde cero**, solo para desarrollo local contra el emulador: cuentas, categorías, movimientos del mes actual y anterior, una obligación (vencida + próxima) y un presupuesto excedido, más `cutoverFlags/{uid}: schemaVersion 2` en el mismo paso. Pensado para dejar de reconstruir manualmente el mismo fixture cada vez que una sesión de UI necesita evidencia visual real de una pantalla v2 (`HomeGate`/`TransactionsGate`/`PaymentsGate` solo muestran v2 con este flag activo). Idempotente por espacio (si ya tiene categorías, no vuelve a sembrar transacciones — solo reconfirma el `cutoverFlag`); fija su propio `GCLOUD_PROJECT=easy-expenses-api` si no viene ya definido (ver el aviso de arriba sobre `singleProjectMode`), así que basta con:
```
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run seed:v2-demo
```
Opcional `-- --email=<email> --password=<password>` (por defecto `v2.demo@easyexpenses.test` / `EasyExpenses2026!`, documentados en el propio script). Como los demás scripts de este apartado, exige `FIRESTORE_EMULATOR_HOST` (vía `getAdminApp()`) — nunca corre contra staging o producción sin `GOOGLE_APPLICATION_CREDENTIALS`, y sembrar datos ficticios ahí no tiene ningún caso de uso legítimo en este proyecto.
