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

**Estado verificado en S-03.1 (2026-08-11): sigue habiendo un solo proyecto
Firebase real, pero ya existe una vía local aislada de él.**

- Un único `.env` local apunta a un único proyecto de Firebase (`PROJECT_ID`).
  No hay `.env.development`, `.env.staging` ni `.env.production`, ni lógica en
  `app.config.ts` que elija configuración según variante de build
  (`EAS_BUILD_PROFILE` o similar) — eso sigue pendiente de **S-03.3**.
- `src/database/index.ts` sí llama a `connectAuthEmulator`/
  `connectFirestoreEmulator` desde S-03.1, pero **solo si**
  `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true` está presente en `.env`. Sin esa
  variable (el caso por defecto, incluido cualquier build real), la app se
  comporta exactamente igual que antes: habla con el proyecto real.
- `firebase.json` + `.firebaserc` (S-03.1) versionan `firestore.rules` y
  `firestore.indexes.json` para el proyecto real (`easy-expenses-api`), pero
  **eso no los despliega**: solo se usan localmente vía
  `firebase emulators:start` hasta que alguien corra `firebase deploy`
  explícitamente (no autorizado en este PR).
- No hay un segundo proyecto de Firebase de staging creado. **S-03.3** lo crea
  y despliega allí las mismas reglas/índices.

Mapa de responsabilidad por sesión, para que quede trazable desde este
documento:

| Entorno | Estado hoy | Sesión que lo resuelve |
| --- | --- | --- |
| **Local / dev** | `npm run emulators` levanta Firestore+Auth emulados con las reglas del repo; la app se conecta si `.env` lo pide (sección 5) | **S-03.1** ✅ cerrada — la validación de propiedad (`userId`) real y la suite de pruebas llegan en **S-03.2** |
| **Staging** | No existe | **S-03.3** 🔐 crea el proyecto de staging con la misma configuración, despliega reglas e índices allí |
| **Producción** | Es, de hecho, el único proyecto que existe hoy — usado también para desarrollo local cuando el emulador está apagado, sin aislamiento | Sigue siendo el proyecto real; **no se toca sin autorización explícita** (prohibición permanente del §2 del plan / §2 de este documento de sesiones). PR-03 no migra datos, solo añade infraestructura versionada alrededor |

**Riesgo que baja de nivel pero no desaparece**: el emulador es opt-in por
variable de entorno, no el default. Si alguien no añade
`EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true` a su `.env` local, sigue escribiendo
contra datos reales sin darse cuenta — la app no avisa de en qué modo está.
Candidato de mejora para una sesión futura (no bloqueante, no es el alcance de
S-03.1): algún indicador visual en dev cuando la app habla con el proyecto
real vs. el emulador.

**Reglas v1 son intencionalmente mínimas todavía**: `firestore.rules` (S-03.1)
solo exige `request.auth != null` por colección (`transactions`, `categories`,
`payments`), deny-by-default para cualquier otra ruta. Verificado que el
emulador las carga sin errores de compilación (`firebase-debug.log`, campo
`--rules C:\dev\easy_expenses\firestore.rules`). **No** valida todavía
propiedad del documento (`userId`), tipos de campo ni monto positivo — eso es
el alcance explícito de **S-03.2**, que también añade la suite de pruebas con
`@firebase/rules-unit-testing` y conecta `test:rules` al CI.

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
