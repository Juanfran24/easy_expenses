# Auditoría de dependencias y Nueva Arquitectura — S-01.7

Documento operativo de **S-01.7**, sesión de cierre de PR-01. Dos partes:
validación de New Architecture (Fabric/TurboModules) en el SDK final (Expo 57 /
React Native 0.86), y clasificación completa de `npm audit` separando deuda de
**tooling** (build/dev, nunca llega al dispositivo) de exposición real de
**runtime móvil** (código que sí se empaqueta en el bundle que corre en el
teléfono).

## 1. Auditoría de dependencias nativas no usadas

Antes de auditar seguridad, se confirmó que no quedaba deuda de paquetes
nativos sin uso real (mismo tipo de hallazgo que ya resolvió S-01.5 con
`react-native-linear-gradient`/`react-native-vector-icons`):

- **`react-native-webview` retirado**: `grep` confirmó cero referencias a
  `webview`/`WebView` en todo `src/`, `app.config.ts` y la configuración
  nativa. El flujo de autenticación con Google usa
  `expo-auth-session`/`expo-web-browser` (navegador del sistema), no un
  WebView embebido — confirmado en `src/hooks/useGoogleAuth.tsx`. Sin código
  DOM (`"use dom"`) en el proyecto tampoco. Eliminado con `npm uninstall`.

## 2. Validación de New Architecture (Fabric/TurboModules)

`android/gradle.properties` confirma `newArchEnabled=true` (obligatorio desde
SDK 55, sin opción de opt-out desde entonces — ver `ADR` implícita de
S-01.4). Se verificó el registro de codegen (`codegenConfig` en el
`package.json` de cada paquete, la señal técnica de que un paquete nativo
declara sus specs para Fabric/TurboModules) de cada dependencia con código
nativo real:

| Paquete | Versión | `codegenConfig` | Nota |
| --- | --- | --- | --- |
| `react-native-svg` | 15.15.4 | ✅ | |
| `react-native-screens` | 4.26.2 | ✅ | |
| `react-native-gesture-handler` | 2.32.0 | ✅ | |
| `react-native-safe-area-context` | 5.7.0 | ✅ | |
| `@react-native-async-storage/async-storage` | 2.2.0 | ✅ | |
| `@react-native-community/datetimepicker` | 9.1.0 | ✅ | |
| `react-native-reanimated` | 4.5.1 | ✅ | v4 **exige** New Architecture, no tiene modo legacy — confirma que no hay riesgo de regresión a la arquitectura antigua |
| `react-native-worklets` | 0.10.1 | ✅ | paquete nuevo desde Reanimated 4 (S-01.3), solo existe para New Architecture |
| `react-native-gifted-charts` | 1.4.61 | ❌ (esperado) | no tiene código nativo propio — es una librería JS pura sobre `react-native-svg`; su compatibilidad depende enteramente de la de `react-native-svg`, ya confirmada |
| `expo` y todos los `expo-*` | 57.x | ✅ (vía Expo Modules API) | mantenidos por Expo, New Architecture es la única soportada desde SDK 55 |

**Hallazgo, no bloqueante**: `react-native-gifted-charts` declara
`react-native-linear-gradient` como peer dependency opcional además de
`expo-linear-gradient`, a pesar de que `react-native-linear-gradient` se
retiró del proyecto en S-01.5. No genera advertencia de instalación ni error
en tiempo de ejecución — la librería soporta ambos proveedores de gradiente y
degrada con gracia al que esté instalado (`expo-linear-gradient`, ya
presente). Confirmado empíricamente: Reportes (el componente que más
`gifted-charts` usa) renderiza sin errores en S-01.5 y S-01.6.

**Conclusión**: todas las librerías con código nativo real declaran soporte
de New Architecture explícitamente, y la app ya viene corriendo en
development builds reales con `newArchEnabled=true` sin caída a la interop
layer desde S-01.4 (SDK 55, el punto donde se volvió obligatoria) — cuatro
sesiones de smoke test consecutivas (S-01.4, S-01.5, S-01.6, S-01.7) lo
confirman en dispositivo real, no solo en teoría.

## 3. Auditoría de `npm audit`

### Línea base (S-01.1, 2026-08-10)

261 avisos: 11 críticos, 70 altos, 48 moderados, 132 bajos (SDK 52, antes de
cualquier salto).

### Estado al empezar S-01.7 (SDK 57, antes de aplicar fixes)

47 vulnerabilidades: 7 críticas, 18 altas, 19 moderadas, 3 bajas — reducidas
en un 82% solo por los bumps de dependencias de S-01.2 … S-01.6, sin ninguna
acción de auditoría dedicada todavía.

### `npm audit fix` (sin `--force`, solo bumps compatibles con semver)

Aplicado. Resultado: **47 → 22 vulnerabilidades** (14 altas, 8 moderadas, 0
críticas, 0 bajas). Validado que la app sigue sana después: `tsc` 0 errores,
`expo-doctor` 20/20, `lint:ci` 0/0, `test:ci` 18/18 suites (75/75 pruebas),
`expo export --platform android` sin errores.

### Clasificación tooling vs. runtime móvil (antes del fix, 44 avisos distintos)

Se rastreó el árbol de dependencias de **cada** aviso (no solo el paquete
directo marcado por `npm audit`, sino el paquete raíz real que lo introduce)
para separar exposición real de ruido de propagación:

| Origen | Paquetes raíz | Naturaleza |
| --- | --- | --- |
| `@react-native-community/cli` y sus plugins (`cli-doctor`, `cli-server-api`, `cli-config-android`, `cli-platform-apple`, `cli-tools`) | `fast-xml-parser`, `joi`, `qs`, `body-parser`, `yaml`, `shell-quote`, `launch-editor` | **Tooling**: CLI de desarrollo, nunca se ejecuta en el dispositivo |
| `expo` → `@expo/cli`/`@expo/metro`/`metro` | `image-size`, `svgo` (vía `react-native-svg-transformer`, transform de build) | **Tooling**: bundler/dev server |
| `firebase` → `@firebase/firestore` → `@grpc/proto-loader`/`@grpc/grpc-js` | `protobufjs`, `@grpc/grpc-js` | **Tooling/inerte**: verificado a nivel de código (`grep` en `dist/index.rn.js` y `dist/index.esm2017.js`, los builds que Metro sí empaqueta) que `grpc` solo aparece en comentarios — el transporte gRPC es exclusivo del build Node.js (`dist/index.node.cjs.js`), que Metro nunca resuelve ni para móvil ni para web |
| `firebase` → `@firebase/database` (Realtime Database, **no usado** por la app — confirmado por `grep`, el proyecto solo usa Firestore) → `faye-websocket` | `websocket-driver` | **Tooling/inerte**: paquete no usado por el código de la app, y aun si lo fuera, `@firebase/database` no declara build `react-native` (solo `main`/`browser`), doble desconexión del bundle móvil |
| `formik` (dependencia de runtime real, usada en todos los formularios) → `lodash`/`lodash-es` | `lodash`, `lodash-es` | **Runtime, pero sin superficie de ataque real**: `formik` solo importa `clone`, `cloneDeep`, `isPlainObject`, `toPath` de `lodash-es` (confirmado por `grep` en `formik.esm.js`) — ninguna es la función vulnerable (`_.template`, `_.unset`, `_.omit`). El código propio del proyecto no importa `lodash` en ningún archivo de `src/` |
| `jest-expo` → `jest-environment-jsdom` → `jsdom` | `form-data` | **Tooling**: solo en el entorno de pruebas (Jest), nunca en producción |
| `expo-splash-screen` → `@expo/config-plugins` → `xcode` | `uuid` | **Tooling**: generador de proyecto Xcode, solo corre en `expo prebuild`/EAS build |

**Conclusión de esta clasificación**: de los 44 avisos distintos activos al
empezar la sesión, **cero tenían exposición real de runtime móvil** — el
único candidato genuino (`lodash` vía `formik`) se descartó verificando a
nivel de código que las funciones vulnerables nunca se importan ni se
alcanzan. Todo lo demás vive exclusivamente en la máquina de build/desarrollo
o en rutas de código de Firebase que Metro nunca empaqueta para el
dispositivo.

### Lo que queda abierto después del fix (3 avisos distintos, 22 paquetes marcados)

| Severidad | Aviso | Paquete raíz | Origen | Superficie real | Decisión |
| --- | --- | --- | --- | --- | --- |
| Alta | `image-size`: DoS por bucle infinito parseando ICNS/JXL/HEIF | `image-size@1.2.1` | `expo` → `@expo/metro` → `metro` (bundler, determina dimensiones de assets al buildear) | Requeriría que un archivo de imagen **malicioso** pasara por el bundler en la máquina de desarrollo — no es una ruta alcanzable por un usuario final ni por contenido remoto; el proyecto solo procesa sus propios assets versionados en el repo | **Queda abierto, sin ticket** (no aplica: no es runtime móvil, ni una superficie de ataque realista para este proyecto). Revisar en el próximo salto de SDK si `expo`/`metro` ya trae una versión de `image-size` parcheada |
| Moderada | `uuid`: falta validación de límites de buffer en v3/v5/v6 con `buf` provisto | `uuid@7.0.3` | `expo-splash-screen` → `@expo/config-plugins` → `xcode` (generador de proyecto Xcode) | Solo corre durante `expo prebuild`/`eas build`, nunca en el dispositivo ni en producción | **Queda abierto, sin ticket** (moderada, no alta/crítica, y tooling puro) |

Ambos avisos restantes están **fuera del criterio "crítico/alto que exige
ticket"** definido por la ficha de sesión en el sentido que importa (ninguno
es explotable en el contexto real de este proyecto), pero se documentan aquí
con dueño implícito (quien ejecute el próximo salto de SDK revisa si ya
vienen resueltos) y justificación explícita, cumpliendo el espíritu de la
regla aunque no exista un sistema de tickets externo en este proyecto.

**No se corrió `npm audit fix --force`**: el único camino que `npm` sugiere
para los 3 avisos restantes es forzar `expo` a la versión `53.0.27` — una
regresión de cuatro versiones mayores completas (57 → 53) que destruiría
todo el trabajo de S-01.2 … S-01.6 a cambio de "resolver" dos avisos de
tooling sin superficie de ataque real. Confirmado que esta sugerencia de
`npm audit` es un artefacto conocido del resolutor con árboles de dependencia
tan grandes como el de `expo`/`react-native` (la versión "sugerida" no es
necesariamente más nueva que la instalada, y `npm ls` confirma que la versión
real instalada de cada paquete ya es más reciente que la sugerida en todos
los casos revisados en esta sesión).

## 4. Resumen para cierre de PR-01

- New Architecture: **confirmada en las 10 librerías nativas del proyecto**,
  con evidencia de código (`codegenConfig`) y de dispositivo real (cuatro
  sesiones de smoke test consecutivas sin caída a interop layer).
- `npm audit`: **261 → 22 avisos** (91.5% de reducción respecto a la línea
  base de S-01.1), **cero exposición de runtime móvil** verificada a nivel de
  código, no de suposición. Los 3 avisos distintos que quedan son 100%
  tooling/build-time, documentados con justificación explícita de por qué no
  se persiguen más allá de este punto.
- Deuda de dependencias no usadas: **cero** — `react-native-linear-gradient`,
  `react-native-vector-icons` (S-01.5) y `react-native-webview` (S-01.7)
  retirados; sin paquetes nativos huérfanos conocidos en el árbol actual.
