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

Todas, salvo `APP_VARIANT`, usan el prefijo `EXPO_PUBLIC_`, que Expo inyecta en el
bundle de cliente en build time (documentado por Expo: cualquier variable con ese
prefijo **no es secreta en el sentido de "oculta del cliente"** — viaja dentro del
bundle. Lo que protege los datos de Firebase no son estas variables, son las
Firestore Security Rules, que es exactamente el motivo de ser de PR-03).

| Variable | Consumida en | Propósito |
| --- | --- | --- |
| `EXPO_PUBLIC_API_KEY` | [`src/config/config.ts`](../src/config/config.ts) → [`src/database/index.ts`](../src/database/index.ts) | `apiKey` de la config de Firebase (`initializeApp`) |
| `EXPO_PUBLIC_AUTH_DOMAIN` | ídem | `authDomain` de Firebase Auth |
| `EXPO_PUBLIC_PROJECT_ID` | ídem | `projectId` de Firebase (determina el proyecto real al que se conecta la app) |
| `EXPO_PUBLIC_STORAGE_BUCKET` | ídem | `storageBucket` de Firebase (no hay Storage en uso activo hoy en el código auditado, pero forma parte de la config estándar del SDK) |
| `EXPO_PUBLIC_MESSAGING_SENDER_ID` | ídem | `messagingSenderId` de Firebase |
| `EXPO_PUBLIC_APP_ID` | ídem | `appId` de Firebase |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID` | Ninguna hoy | ID del cliente OAuth de Android. El código no la lee: Google identifica la app por paquete y huella |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB` | [`src/hooks/useGoogleAuth.tsx`](../src/hooks/useGoogleAuth.tsx) | ID del cliente OAuth web. El inicio de sesión con Google lo usa como `webClientId` para obtener el token que valida Firebase |
| `EXPO_PUBLIC_BANK_ALERT_QA` | [`src/features/bank-alerts/PendingAlertsEntry.tsx`](../src/features/bank-alerts/PendingAlertsEntry.tsx) | **Solo QA.** Con `true` (valor exacto), Movimientos en Personal (Android) muestra «Importar alerta» (pegar texto) y «Simular alerta detectada» (guarda un borrador ficticio fijo y publica el aviso). Para los usuarios la detección de alertas bancarias es automática: **nunca debe definirse en builds de producción** ni en `.env` compartidos; sin ella, Movimientos solo muestra «Por revisar (n)» cuando hay borradores. [`build.gradle`](../modules/bank-alerts/android/build.gradle) del módulo también la lee, pero solo de la terminal, no de `.env`: con `true`, el build acepta además notificaciones de prueba enviadas por adb. El perfil `production` de EAS se detiene si está encendida |
| `EXPO_PUBLIC_BANK_ALERTS_SMS` | [`app.config.ts`](../app.config.ts), [`plugins/withBankAlertSms.js`](../plugins/withBankAlertSms.js) | Interruptor de compilación del canal SMS. Con `true` (valor exacto) **al ejecutar prebuild**, el manifiesto declara `RECEIVE_SMS` y el receptor, y la app ofrece «SMS del banco». Sin ella no se declaran, y un prebuild sin la variable retira lo que añadió uno anterior. No definirla en builds para Google Play hasta que Google apruebe el uso del permiso; el perfil `production` de `eas.json` la fija en `false`. Ver «Cambiar el canal SMS», debajo |
| `EXPO_PUBLIC_PRIVACY_POLICY_URL` | [`notice.ts`](../src/features/privacy-consent/notice.ts), [`AccountDeletionScreen.tsx`](../src/features/account-deletion/AccountDeletionScreen.tsx) | Dirección pública de la política. Sin ella, o si no responde, nadie puede registrarse |
| `APP_VARIANT` | [`app.config.ts`](../app.config.ts) | Con `alertsqa` genera la app de pruebas «Platario Prueba»; exige apuntar a staging o a los emuladores. Ausente o vacía, genera la app normal. Cualquier otro valor detiene el build. Ver sección 7 |

### Cambiar el canal SMS

`EXPO_PUBLIC_BANK_ALERTS_SMS` se aplica al ejecutar prebuild, no al compilar. Una
carpeta `android/` existente conserva la elección anterior.

1. Definir la variable en la terminal. Para apagarla, usar `false` en vez de
   quitarla: si falta, Expo toma el valor de `.env`.
2. **Repetir `npx expo prebuild --platform android` antes de cualquier build de
   release posterior al cambio.**
3. Comprobar el **artefacto final**, no solo la configuración. Sin el canal, ninguno
   de estos comandos debe mostrar resultados:

   ```powershell
   # AAB
   java -jar bundletool.jar dump manifest --bundle app-release.aab | Select-String "RECEIVE_SMS|BankSmsReceiver"
   # APK
   apkanalyzer manifest print app-release.apk | Select-String "RECEIVE_SMS|BankSmsReceiver"
   ```

Si el manifiesto contiene `RECEIVE_SMS`, no subir el artefacto a ninguna pista de
Play. Si la variable está también en el entorno de producción de EAS, EAS CLI avisa y
usa el valor de `eas.json`. Si aun así llega con `true` al perfil `production`,
`app.config.ts` detiene el build ([sección 8](#8-compilación-de-producción)). Un
`APP_VARIANT` mal escrito también lo detiene.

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
  No hay `.env.development`/`.env.staging`/`.env.production`, y la app nunca
  apunta a staging automáticamente: hay que definir a mano el
  `PROJECT_ID`/`API_KEY`/etc. de `easy-expenses-staging`. La variante `alertsqa`
  (sección 7) tampoco los elige; comprueba que sean los de staging y, si no,
  detiene el build.
- `src/database/index.ts` llama a `connectAuthEmulator`/
  `connectFirestoreEmulator` **solo si** `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true`
  está en `.env`. Sin esa variable (el caso por defecto), la app habla con
  el proyecto que tenga configurado en `.env` — real o staging, según qué
  credenciales se hayan puesto ahí.
- `firebase.json` + `.firebaserc` versionan `firestore.rules` y
  `firestore.indexes.json`, con dos alias: `default` (`easy-expenses-api`,
  producción) y `staging` (`easy-expenses-staging`, creado en S-03.3).
  Producción recibió las reglas de este repositorio en agosto de 2026
  ([ficha S-05.8b](SESIONES_POTENCIACION_EASY_EXPENSES.md)). Lo posterior (reglas,
  índices, Functions y web) solo está en `staging`.

Mapa de responsabilidad por sesión, para que quede trazable desde este
documento:

| Entorno | Estado hoy | Sesión |
| --- | --- | --- |
| **Local / dev** | `npm run emulators` levanta Firestore+Auth emulados con las reglas del repo; la app se conecta si `.env` lo pide (sección 5) | **S-03.1** ✅ |
| **Staging** (`easy-expenses-staging`) | Proyecto real creado, Firestore Native en `nam5` (misma región que prod), `firestore.rules`/`firestore.indexes.json` del repo desplegados, Authentication con Email/Password habilitado, App Check para Firestore en modo monitor (`Unenforced`) | **S-03.3** ✅ — verificado con una prueba en vivo (dos usuarios reales, ver ficha de sesión) |
| **Producción** (`easy-expenses-api`) | Único proyecto que la app real usa. Tiene las reglas de agosto de 2026; faltan las actuales, los índices, las Functions y la web | **No se toca sin autorización explícita** (prohibición permanente del §2 del plan). Pasos en la [lista de salida](qa/2026-12-24-lista-de-salida.md) |

**Qué avisa y qué se detiene**: los emuladores y staging se eligen a mano; si nadie
cambia `.env`, la app habla con producción.

- **En el equipo**, sin `APP_VARIANT`, `app.config.ts` escribe en la consola a qué
  proyecto apunta: «ATENCIÓN: Platario apunta a PRODUCCIÓN (easy-expenses-api)», otro
  proyecto, los emuladores o ninguno. Aparece al ejecutar `expo start`, `prebuild` o
  Gradle. **Solo avisa, no se detiene**; dentro de la app no se muestra nada.
- **En EAS**, todo perfil distinto de `production` se detiene si apunta a producción
  ([sección 8](#8-compilación-de-producción)).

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

## 7. Variante de pruebas «Platario Prueba»

`APP_VARIANT=alertsqa` genera una app que se instala junto a la normal, para probar
la detección de alertas bancarias contra **staging, nunca contra producción**.

| | App normal | `alertsqa` |
| --- | --- | --- |
| Nombre | Platario | Platario Prueba |
| Paquete | `app.platario` | `app.platario.alertsqa` |
| Esquema de enlaces | `platario` | `platarioalertsqa` |

El esquema cambia para que las dos apps no compitan por los mismos enlaces. El
código actual no recibe enlaces, y el inicio de sesión con Google no usa el esquema.

La variante **no elige** el proyecto de Firebase, y el `.env` local apunta por defecto a
producción (sección 3). Por eso `app.config.ts` detiene el build si no se cumple todo
esto:

- `EXPO_PUBLIC_PROJECT_ID` es `easy-expenses-staging`.
- `EXPO_PUBLIC_AUTH_DOMAIN` es `easy-expenses-staging.firebaseapp.com`.
- `EXPO_PUBLIC_API_KEY` no está vacía.
- `EXPO_NO_DOTENV` es `1` o `true`: Expo no lee `.env`, y un valor olvidado queda
  vacío en vez de tomarse de producción.

Con `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true` no se exige nada de lo anterior, porque la
app usa los emuladores locales.

> La comprobación **no sabe a qué proyecto pertenece la clave de API**. Compararla con
> la de la app web de staging y, tras el primer registro en la app, confirmar que el
> usuario aparece en Authentication de staging.

### Pasos del responsable en staging

Todo es en `easy-expenses-staging`.

- **Ya existe** desde la [certificación del 19 de diciembre](qa/2026-12-19-certificacion-oauth-staging.md):
  el plan Blaze, el proveedor Google, el cliente OAuth web y las siete Functions,
  incluida una versión de `recordPrivacyConsent` anterior a las alertas.
- **Registradas el 23 de diciembre de 2026:** la app Android `app.platario.alertsqa` y su huella SHA-1.
  Google ya creó su cliente OAuth. Los pasos 1 y 2 quedan como referencia.

1. **Registrar la app.** Firebase → Configuración del proyecto → Tus apps → Añadir
   app → Android, con el paquete `app.platario.alertsqa`.
2. **Añadir la huella SHA-1** del APK. Este paso se hace **después** de
   [generar el APK](#generar-el-apk). Desde la raíz del repositorio, con una versión
   instalada en `build-tools` en lugar de `<versión>`:

   ```powershell
   & "$env:ANDROID_HOME\build-tools\<versión>\apksigner.bat" verify --print-certs android\app\build\outputs\apk\release\app-release.apk
   ```

   También sirve `.\gradlew.bat signingReport` (variante `release`), dentro de
   `android/` y después del prebuild. Google comprueba paquete y huella: sin este
   registro falla el acceso con Google. El acceso por correo no lo necesita.

   El build local de release se firma con el `debug.keystore` de la plantilla de Expo,
   que es **público**: cualquiera puede firmar con él. Vale solo para esta variante en
   staging. **No registrar esa huella en producción.**
3. **Reutilizar el cliente OAuth web de staging** que ya existe. Su ID es el valor de
   `EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB`; comprobar en Authentication → Google que el
   proveedor lo acepta. El de producción no sirve.
4. **Usar la clave de API de la app web** de staging. La app usa el SDK de
   JavaScript, que no envía paquete ni huella: una clave restringida a apps Android,
   o a sitios web concretos, puede rechazarla. Revisarlo en Google Cloud →
   Credenciales, sin quitar restricciones a las claves de producción.
5. **Mantener App Check sin exigir** en Firestore, Authentication y
   `recordPrivacyConsent`. La app no envía tokens de App Check
   ([detalle](qa/APP_CHECK_ENFORCEMENT.md)).
6. **Autorizar el despliegue de `recordPrivacyConsent`** antes de instalar la app
   (ver «Orden de despliegue»).

No hace falta `google-services.json`: la app no usa el SDK nativo de Firebase. No
descargarlo ni versionarlo.

### Generar el APK con Expo, para compartir

El perfil `preview` de `eas.json` compila esta variante en los servidores de Expo y
entrega un enlace de instalación:

```powershell
$env:EXPO_NO_DOTENV = "1"
npx eas-cli@latest build --platform android --profile preview
```

- **Las variables están en el entorno `preview` de Expo**, separadas de las de
  `development` y `production` desde el 26 de diciembre de 2026: las de staging,
  `APP_VARIANT=alertsqa` y `EXPO_NO_DOTENV=1`. Antes, una sola variable servía para los
  tres entornos: al cambiar una, comprobar en qué entornos está.
- **La firma es propia y la guarda Expo.** Su huella no es la del APK local: cada una se
  registra en Firebase de staging. Un APK no se puede instalar encima del otro; hay que
  desinstalar primero.
- Para quien la prueba: usar datos inventados. Nada pasa a la app de Google Play.

### Generar el APK

En una terminal nueva, y **la misma para los dos comandos**. Al compilar, Gradle vuelve
a evaluar `app.config.ts` y genera el JavaScript con las variables de ese momento:

- Sin emuladores, el build se detiene con el mismo error si `EXPO_PUBLIC_PROJECT_ID` o
  `EXPO_PUBLIC_AUTH_DOMAIN` no son los de staging, `EXPO_PUBLIC_API_KEY` está vacía o
  `EXPO_NO_DOTENV` no es `1` ni `true`. Las demás variables no se comprueban.
- Con `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true` no se comprueba ninguna de esas cuatro.
- Si falta `APP_VARIANT`, **la comprobación no actúa**: el paquete seguiría siendo el de
  pruebas, pero el JavaScript podría tomar los valores de producción de `.env`. La
  consola avisa a qué proyecto apunta: si dice «PRODUCCIÓN», cancelar.

```powershell
$env:EXPO_NO_DOTENV = "1"
$env:APP_VARIANT = "alertsqa"
$env:EXPO_PUBLIC_BANK_ALERTS_SMS = "false"   # "true" para probar SMS
$env:EXPO_PUBLIC_BANK_ALERT_QA = "false"     # "true" solo para avisos de prueba por adb
# Valores de staging:
#   EXPO_PUBLIC_API_KEY, EXPO_PUBLIC_AUTH_DOMAIN, EXPO_PUBLIC_PROJECT_ID,
#   EXPO_PUBLIC_STORAGE_BUCKET, EXPO_PUBLIC_MESSAGING_SENDER_ID, EXPO_PUBLIC_APP_ID,
#   EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB, EXPO_PUBLIC_PRIVACY_POLICY_URL

npx expo prebuild --platform android --clean
Push-Location android; .\gradlew.bat :app:assembleRelease; Pop-Location
```

`--clean` borra y vuelve a crear `android/`, que no se versiona. Es necesario al
entrar y al salir de la variante: sin él quedan los esquemas de la app anterior.

Antes de instalar, comprobar en el APK:

- `apkanalyzer manifest application-id` devuelve `app.platario.alertsqa`. Si
  devuelve `app.platario`, no instalarlo: podría reemplazar la app en uso.
- `assets/index.android.bundle` contiene `easy-expenses-staging` y no
  `easy-expenses-api`.
- `RECEIVE_SMS` aparece solo si se pidió.

Instalar en el S23 requiere un `SI` explícito para cada variante. Al terminar,
cerrar la terminal y ejecutar `prebuild --clean` para recuperar la app normal.

### Orden de despliegue

1. **Function `recordPrivacyConsent`** en el proyecto que use la app:
   `npx firebase deploy --only functions:recordPrivacyConsent --project easy-expenses-staging`.
2. **Después**, la app con la detección.

La versión anterior de la Function rechaza el consentimiento de las alertas, y la
app no activa un canal si el servidor no lo registra. La versión nueva sigue
aceptando a las apps anteriores.

**En staging**, seguir la [guía de certificación](qa/2026-12-19-certificacion-oauth-staging.md).
El CLI pide los parámetros `DELETION_*` aunque se despliegue una sola Function, salvo
que estén en `functions/.env.easy-expenses-staging`, que no se versiona.

**En producción**, las reglas de Firestore van antes que las Functions, y estas antes que
la app. Requiere el plan Blaze. Ver
[«Publicación y operación»](qa/2026-12-05-privacidad-y-tiendas.md#publicación-y-operación).

Cada despliegue requiere autorización.

## 8. Compilación de producción

El AAB de Google Play sale solo del perfil `production` de [`eas.json`](../eas.json), en
los servidores de EAS. Los pasos para publicarlo están en la
[lista de salida](qa/2026-12-24-lista-de-salida.md).

### Qué detiene el build

`app.config.ts` nombra todas las variables que fallan, nunca su valor:

| Variable | Se detiene si… |
| --- | --- |
| `EXPO_PUBLIC_API_KEY` | Falta |
| `EXPO_PUBLIC_PROJECT_ID` | No es `easy-expenses-api` |
| `EXPO_PUBLIC_AUTH_DOMAIN` | No es `easy-expenses-api.firebaseapp.com` |
| `EXPO_PUBLIC_STORAGE_BUCKET` | No empieza por `easy-expenses-api.` |
| `EXPO_PUBLIC_MESSAGING_SENDER_ID` | Falta. Es el número del proyecto |
| `EXPO_PUBLIC_APP_ID` | No empieza por `1:<número del proyecto>:` |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB` | No empieza por `<número del proyecto>-` |
| `EXPO_PUBLIC_PRIVACY_POLICY_URL` | Falta, no es `https` o contiene `staging` |
| `EXPO_PUBLIC_USE_FIREBASE_EMULATOR`, `EXPO_PUBLIC_BANK_ALERT_QA`, `EXPO_PUBLIC_BANK_ALERTS_SMS` | Valen `true` |
| `APP_VARIANT` | Tiene cualquier valor |

No puede saber a qué proyecto pertenece la clave de API, ni si el número del proyecto es
el de producción, ni si la política responde. Eso se revisa en la lista de salida.

### Los demás perfiles

`development`, `preview` y cualquier otro perfil son para pruebas. El build se detiene si
`EXPO_PUBLIC_PROJECT_ID` o `EXPO_PUBLIC_AUTH_DOMAIN` faltan o son de `easy-expenses-api`.
Con `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true` no se exigen, porque no se usa ningún proyecto
real. Tampoco aquí se puede saber a qué proyecto pertenece la clave de API.

Cada perfil toma las variables del entorno de EAS con su mismo nombre (`environment` en
`eas.json`). Hay que definir las de staging en `development` y en `preview` antes del primer
build. La app de `development` carga después el JavaScript de Metro, que usa el `.env` del
equipo: ahí vale el aviso de la consola, no esta comprobación.

### Dónde actúa

Depende de `EAS_BUILD_PROFILE`, que [solo existe en los servidores de EAS][eas-variables].
Antes de subir el código, EAS CLI también evalúa `app.config.ts` en el equipo, dos veces:
primero solo con el `env` de `eas.json` y después con las variables del proyecto. Ahí la
comprobación no actúa, y por eso `eas build` no falla por una variable que aún no se ha
cargado. En esa evaluación la consola puede avisar de que falta el proyecto o nombrar otro:
el que cuenta es el del servidor.

- **No añadir `EAS_BUILD_PROFILE` a `eas.json`** ni dejarla en la terminal: la primera
  evaluación fallaría siempre.
- Las ocho primeras variables van en el entorno `production` de EAS, con visibilidad
  «Plain text» o «Sensitive». No sirve «Secret»: no se puede leer fuera de EAS, y estos
  valores viajan dentro de la app de todos modos.
- `.env` no interviene: Git lo ignora y no se sube.

Para comprobar las variables sin gastar una compilación (PowerShell, con sesión en EAS):

```powershell
$env:EXPO_NO_DOTENV = "1"
npx eas-cli@latest env:exec production "set EAS_BUILD_PROFILE=production&& npx expo config --type public"
```

Si falta algo, el error lo nombra. Si no, muestra la configuración.

### Decisiones de `eas.json`

- **`credentialsSource: remote`:** EAS guarda la clave de subida, así no hay claves en el
  equipo ni en el repositorio. Google firma la app con otra clave y permite cambiar la de
  subida si se pierde.
- **`track: internal` y `releaseStatus: draft`:** `eas submit` deja un borrador que nadie
  recibe hasta publicarlo en Play Console. La prueba interna permite comprobar la app ya
  firmada por Google; después, el mismo AAB pasa a la prueba cerrada sin volver a compilar.
- **Sin `.easignore`:** sustituiría a todos los `.gitignore`, y un olvido subiría claves.
  EAS sí sube los archivos sin confirmar que Git no ignora: compilar con el árbol limpio.

### Permisos y copias de seguridad

`app.config.ts` retira los permisos que las librerías declaran y la app no usa: mostrarse
sobre otras apps, almacenamiento, biometría, origen de la instalación e insignias de
fabricantes. En debug se conserva `SYSTEM_ALERT_WINDOW`, que usan las herramientas de
desarrollo. Si algún día se usan `requireAuthentication` de SecureStore o
`setBadgeCountAsync`, hay que quitar su permiso de esa lista.

Las copias de Android están apagadas (`allowBackup: false`). Desde Android 12 eso no
impide que algunos teléfonos copien los datos al cambiar de equipo
([Android][android-copias]); [`withoutDeviceTransfer`](../plugins/withoutDeviceTransfer.js)
los excluye también ahí. Al cambiar de teléfono hay que iniciar sesión de nuevo.

Estos cambios se aplican al ejecutar prebuild. EAS lo hace siempre; una carpeta
`android/` local conserva los permisos anteriores hasta repetirlo.

### Revisar el AAB

```powershell
java -jar bundletool.jar dump manifest --bundle platario.aab | Select-String "package=|uses-permission|allowBackup|dataExtractionRules"
tar -xf platario.aab base/assets/index.android.bundle
Select-String -Path base\assets\index.android.bundle -Pattern "easy-expenses-(api|staging)" -AllMatches | ForEach-Object { $_.Matches.Value } | Sort-Object -Unique
```

- El paquete es `app.platario`, `allowBackup` es `false` y las reglas son
  `@xml/no_data_extraction`.
- Solo pide `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`,
  `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `VIBRATE`, `c2dm.permission.RECEIVE` y el permiso
  interno `app.platario.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`.
- El JavaScript contiene `easy-expenses-api` y no `easy-expenses-staging`.

[eas-variables]: https://docs.expo.dev/eas/environment-variables/usage/#built-in-environment-variables
[android-copias]: https://developer.android.com/identity/data/autobackup#EnablingAutoBackup

## Correos de cuenta y dominio

- `platario.app` queda reservado para producción; las pruebas usarán `staging.platario.app`.
- La configuración del envío está en [`functions/emails/README.md`](../functions/emails/README.md).
