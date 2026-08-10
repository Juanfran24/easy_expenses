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

**Estado actual verificado (2026-08-10): un solo entorno.** No existe distinción
en código ni en configuración entre desarrollo, staging y producción:

- Un único `.env` local apunta a un único proyecto de Firebase (`PROJECT_ID`).
  No hay `.env.development`, `.env.staging` ni `.env.production`, ni lógica en
  `app.config.ts` o en `src/database/index.ts` que elija configuración según
  variante de build (`EAS_BUILD_PROFILE` o similar).
- `src/database/index.ts` no llama a `connectFirestoreEmulator` ni
  `connectAuthEmulator` bajo ninguna condición: **no hay wiring al emulador de
  Firebase todavía**. Cualquier desarrollo local hoy escribe contra el proyecto
  real configurado en `.env`, sea cual sea.
- No hay un segundo proyecto de Firebase de staging creado ni referenciado en el
  repo (no hay `.firebaserc` — confirmado, no existe en la raíz).

Este estado es exactamente el que **PR-03 existe para cerrar**, no un hallazgo
nuevo: el propio plan (§ mapa de PR-03) lo señala como bloqueador de
publicación. Mapa de responsabilidad por sesión, para que quede trazable desde
este documento:

| Entorno | Estado hoy | Sesión que lo resuelve |
| --- | --- | --- |
| **Local / dev** | Corre contra el único proyecto real vía `.env`, sin emulador | **S-03.1** añade `firebase.json` + Firebase Emulator Suite (Firestore + Auth) y el procedimiento para apuntar la app al emulador |
| **Staging** | No existe | **S-03.3** 🔐 crea el proyecto de staging con la misma configuración, despliega reglas e índices allí |
| **Producción** | Es, de hecho, el único proyecto que existe hoy — usado también para desarrollo local, sin aislamiento | Sigue siendo el proyecto real; **no se toca sin autorización explícita** (prohibición permanente del §2 del plan / §2 de este documento de sesiones). PR-03 no migra datos, solo añade infraestructura versionada alrededor |

**Riesgo activo que este documento hace explícito** (no introducido por esta
sesión, pero no estaba escrito en ningún lado hasta ahora): mientras S-03.1 no
esté cerrada, **cualquier desarrollo o prueba manual local escribe contra datos
reales**, porque no hay separación de entorno ni emulador. Hasta entonces,
cualquier sesión que necesite probar escritura de datos debe hacerlo con cuidado
adicional y, si es posible, contra un usuario de prueba dedicado — no hay
red de seguridad técnica todavía, solo disciplina manual.

## 4. Cómo configurar el entorno local hoy

1. Crear `.env` en la raíz del repo (no versionado) con las ocho variables de la
   tabla de la sección 2.
2. Los valores reales de Firebase se obtienen de la consola del proyecto
   configurado — fuera del alcance de este documento, que no expone secretos.
3. `npx expo start` (o `npm run start:clear` tras cambios de config nativa)
   levanta el bundler; Expo inyecta las variables `EXPO_PUBLIC_*` del `.env` en
   build time.
4. No existe todavía un paso "apuntar al emulador": llega con S-03.1.
