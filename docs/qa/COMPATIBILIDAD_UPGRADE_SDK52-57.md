# Matriz de compatibilidad — Expo SDK 52 → 57

Documento operativo de **S-01.1**. Investigación hecha con un agente de research
sobre las release notes oficiales de Expo (`expo.dev/changelog`), la tabla de
compatibilidad de Reanimated, e issues de GitHub de las librerías afectadas.
Fecha de la investigación: 2026-08-10, con SDK 57 ya publicado (30-jun-2026),
así que las cinco migraciones tienen release notes finales, no betas.

**Regla de lectura**: cuando una fila dice "no confirmado con fuente oficial" o
similar, la sesión del salto correspondiente (S-01.2 … S-01.6) debe
re-verificarlo contra la documentación vigente en el momento de ejecutarse, no
asumir que sigue igual que en esta investigación. Esta matriz es un punto de
partida informado, no un oráculo.

**Actualización S-01.2 (2026-08-10) — salto 52→53 ejecutado, ambos hallazgos
confirmados en dispositivo real**: el riesgo de `firebase`/`initializeAuth()`
predicho abajo ocurrió exactamente como se documentó (`Component auth has not
been registered yet`), y se resolvió con `unstable_enablePackageExports:
false` en `metro.config.js`. Además apareció un **segundo problema no
predicho por esta investigación**: `expo-font@13.3.2` ahora resuelve fuentes a
través de `expo-asset`, cuyo módulo nativo `ExpoAsset.downloadAsync` depende
de `expo.modules.interfaces.filesystem.AppDirectories` — provisto por
`expo-file-system`, que este proyecto nunca había instalado como dependencia
directa. Sin él, la carga de fuentes queda colgada indefinidamente (sin
crashear, sin loguear error) y la app no sale nunca del splash. Se resolvió
instalando `expo-file-system` y reconstruyendo el development build. Detalle
completo en la ficha de S-01.2 del documento de sesiones.

**Actualización S-01.3 (2026-08-11) — salto 53→54 ejecutado**: `async-storage`
quedó en `2.2.0` automáticamente vía `expo install --fix`, tal como recomendaba
la fila de abajo — no hizo falta fijarlo a mano. El plugin de Babel de
Reanimated 4/`react-native-worklets` se resolvió solo (`babel-preset-expo`
auto-detecta el paquete instalado). Dos hallazgos **no predichos** por esta
matriz: (1) `babel-preset-expo` y el transformer de SVG (`react-native-svg-
transformer` → `metro-react-native-babel-transformer`) dejaron de estar
disponibles como dependencias transitivas hoisted, rompiendo Jest y `expo
export` respectivamente — resuelto añadiéndolas como `devDependencies`
explícitas; (2) **Android 15 hace obligatorio el modo edge-to-edge**, y
`StatusBar.backgroundColor` (de `react-native`) queda sin efecto — la barra de
estado se vuelve transparente por diseño y el color de fondo real debe venir
del contenedor raíz de la app, no del componente `StatusBar`. Provocó una
regresión visual real (franja clara detrás de la barra de estado, layout
desplazado) que el usuario detectó en el smoke test. Detalle completo y fix en
la ficha de S-01.3.

**Actualización S-01.5 (2026-08-11) — salto 55→56 ejecutado, el de mayor
riesgo del recorrido según esta matriz**: el hallazgo (b) de la fila "Bridge /
interop layer" / "`@react-navigation/native`, `@react-navigation/bottom-tabs`"
se confirmó exactamente como predicho — `expo-doctor` marcó incompatibilidad
directa entre `expo-router` y `@react-navigation/*` a partir de SDK 56 — pero
la resolución real fue más profunda de lo que anticipaba la matriz: en vez de
correr el codemod sugerido por Expo (`expo-codemod
sdk-56-expo-router-react-navigation-replace`, que asume que se sigue usando
expo-router como router), se **retiró `expo-router` del proyecto por
completo**, ejecutando la contingencia que ya dejaba condicionada `ADR-0001`.
Esto reveló un hallazgo no anticipado ni por esta matriz ni por esa ADR:
expo-router proveía un `NavigationContainer` implícito que hubo que declarar a
mano — ver la actualización de `ADR-0001` para el detalle completo. El
hallazgo (a) (eliminación de la interop layer, `react-native-linear-gradient`
como sospechoso) **no se pudo confirmar ni descartar**: la deuda técnica ya se
había resuelto antes de este salto (`react-native-linear-gradient` y
`react-native-vector-icons` estaban sin uso real en el código y se
desinstalaron en esta misma sesión, antes del salto), así que no había ningún
componente no-Fabric expuesto al riesgo cuando se ejecutó. `react-native-svg`
y `react-native-gifted-charts` (reportes con gráficos) siguen renderizando
correctamente en dispositivo real. Regresión adicional no listada en esta
matriz: TypeScript saltó 5.9→6.0 vía `expo install --fix` (no un salto de
Expo SDK en sí, pero arrastrado por él) y TS 6.0 cambió el default de
`types` a `[]`, dejando de auto-incluir `@types/jest` — sin relación con
React Native/Expo, documentado aquí porque aterrizó en la misma sesión.

## Panorama de versiones por SDK

| SDK | React Native | React | Node.js mínimo | New Architecture |
| --- | --- | --- | --- | --- |
| **52 (actual)** | 0.76 | 18.3.1 | no confirmado con fuente oficial (≥18 probable) | default, opt-out permitido (el proyecto ya tiene `newArchEnabled: true`) |
| 53 | 0.79.0 | 19.0.0 | ≥20 (Node 18 llegó a EOL 30-abr-2025) | default, opt-out todavía permitido |
| 54 | 0.81 | 19.1 | ≥20.19.4 | última release con soporte a Legacy Architecture |
| 55 | 0.83 | 19.2 | 20.19.4 / 22.13.0 / 24.3.0 / 25.0.0 | **obligatoria** — `newArchEnabled` se elimina de `app.json` |
| 56 | 0.85 | 19.2 (sin cambio) | 20.19.4 | obligatoria; ver fila "Bridge/interop" del salto 55→56 |
| 57 | 0.86 | 19.2 (sin cambio) | no especificado en el changelog oficial | sin cambios — release explícitamente "no breaking" |

**Dato clave para este proyecto**: `app.config.ts` ya tiene `newArchEnabled: true`
desde SDK 52. Los hitos oficiales de New Architecture (obligatoria en 55,
interop eliminado en 56) **no dan ningún período de gracia adicional** aquí:
cualquier librería que hoy funcione gracias a la interop layer dejará de
funcionar en cuanto esa capa se borre del código, sin importar la fecha oficial
de "obligatoriedad".

## Salto 52 → 53

| Librería/tema | Cambio relevante | Acción requerida |
| --- | --- | --- |
| React | 18.3.1 → 19.0.0, con sus propios breaking changes | Revisar guía de migración de React 19; `npx expo install --fix` |
| Node.js (tooling) | Node 18 sin soporte; SDK 53 exige ≥20 | Actualizar Node en CI/local antes de tocar el proyecto |
| Metro / `package.json#exports` | Metro 0.82 activa por defecto la resolución de `exports`/`imports` (antes opt-in) | Riesgo para paquetes ESM mal empaquetados — ver `gifted-charts-core` abajo |
| **`firebase` (JS SDK)** | **Riesgo confirmado por issues abiertos**: `initializeAuth()` con Hermes puede crashear con `INTERNAL ASSERTION FAILED: Expected a class definition` ([firebase-js-sdk#9020](https://github.com/firebase/firebase-js-sdk/issues/9020), firebase 11.7.1 + Expo 53 + RN 0.79, **sin fix confirmado** a la fecha del reporte); también `Component auth has not been registered yet` ([expo#36496](https://github.com/expo/expo/issues/36496)) | **Probar `initializeAuth`+`getReactNativePersistence` de inmediato al migrar** (es exactamente el patrón que usa `src/database/index.ts`). Workaround si falla: `getAuth(app)` sin persistencia (se pierde persistencia de sesión), o `unstable_enablePackageExports: false` en `metro.config.js`. Re-verificar el estado del issue al momento del salto — puede que ya tenga fix |
| `react-native-gifted-charts` / `gifted-charts-core` (ESM puro) | Sin issue específico encontrado, pero el patrón de fallo (doble resolución CJS/ESM) es consistente con lo que **U-00.1 ya documentó en Jest** (interop ESM/default-export roto ahí) | Tratar como riesgo a probar en el smoke test (paso 5, gráficos), no como breaking confirmado |
| `react-native-gesture-handler` / `react-native-safe-area-context` / `react-native-screens` | Bump aprox. a gesture-handler `~2.24.0`, safe-area-context `5.4.0`, screens `~4.11.1` (deducido de notas del salto 54) | `npx expo install --fix`, no fijar versiones a mano |
| `expo-router` | v4 → v5 (redirects en build-time, guarded groups, prefetching) | Sin acción obligatoria — el proyecto no usa rutas de archivo (ADR-0001) |
| `react-native-linear-gradient` | Sin cambio nuevo, pero sigue sin soporte Fabric estable (3.0.0 en beta, `3.0.0-beta.2`) mientras el proyecto ya corre New Architecture | Riesgo acumulado, no urgente en este salto. Candidato a **reemplazar por `expo-linear-gradient`** (ya instalada, redundante) antes de llegar al salto 55→56 |
| `react-native-vector-icons`, `react-native-reanimated`, `react-native-svg`, `@react-navigation/*`, `expo-splash-screen` | Sin breaking change documentado específicamente para este salto | `expo install --fix` |

## Salto 53 → 54

| Librería/tema | Cambio relevante | Acción requerida |
| --- | --- | --- |
| Node.js (tooling) | Mínimo sube a 20.19.4 | Actualizar Node |
| **`@react-native-async-storage/async-storage`** | **Riesgo confirmado**: v1.24.x causa conflictos con New Architecture; v2.2.0 sí es compatible con SDK 54+; v3.x reportado como incompatible con SDK 54+ ([expo#43757](https://github.com/expo/expo/issues/43757), abierto sin resolver; [expo#33315](https://github.com/expo/expo/issues/33315), Expo fuerza 1.23.1 vía `expo install` sin explicación de mantenedores) | **Fijar explícitamente `@react-native-async-storage/async-storage@2.2.0`** al migrar, no confiar en lo que `expo install` resuelva por defecto. Probar login/persistencia de Firebase Auth de inmediato (es la persistencia real que usa `src/database/index.ts`) |
| `react-native-safe-area-context` | RN deprecia su propio `<SafeAreaView>` nativo en favor de esta librería | Confirmar por grep que no queda ningún `SafeAreaView` importado de `"react-native"` en vez de `"react-native-safe-area-context"` |
| `react-native-reanimated` | v4 requiere **exclusivamente New Architecture** (ya la tiene el proyecto) y separa el motor de worklets en `react-native-worklets`. Tabla oficial: Reanimated 4.1.x soporta RN 0.78–0.82, cubriendo RN 0.81 de SDK 54 | Instalar `react-native-worklets` como dependencia nueva; cambiar el plugin de Babel de `react-native-reanimated/plugin` a `react-native-worklets/plugin` en `babel.config.js` (creado en S-00.1) |
| JSC (motor JS) | Soporte de JavaScriptCore eliminado de React Native; solo Hermes | Confirmar que ningún flavor de build fuerce JSC (no se detectó configuración así en la auditoría de S-01.1) |
| `react-native-gesture-handler` / `screens` | Bump: gesture-handler `~2.24.0→~2.28.0`, safe-area-context `5.4.0→~5.6.0`, screens sin número exacto confirmado | `expo install --fix` |
| `expo-router` | v5 → v6: Native Tabs (beta), link preview, modal web | Revisar si choca con las tabs custom de `src/navigation/bottomTab` — no debería, el proyecto no usa rutas de archivo |
| `@expo/vector-icons` | Algunos íconos renombrados/eliminados | Revisión visual de los íconos usados tras el bump (`MaterialIcons`, `FontAwesome5` — ver inventario de U-00.2) |
| `firebase`, `react-native-svg`, `react-native-linear-gradient`, `@react-navigation/*` | Sin breaking change adicional documentado más allá de lo ya señalado en 52→53 | Re-verificar que el crash de `initializeAuth` siga o no presente |

## Salto 54 → 55

| Librería/tema | Cambio relevante | Acción requerida |
| --- | --- | --- |
| New Architecture | Se vuelve **obligatoria y única**; `newArchEnabled` se elimina de `app.json`. La interop layer para módulos "legacy" **sigue presente** en esta versión (se elimina recién en RN 0.85 = SDK 56, según fuentes de comunidad) | Quitar la clave `newArchEnabled` de `app.config.ts` (queda obsoleta/ignorada) |
| Node.js (tooling) | Rango soportado: `^20.19.4, ^22.13.0, ^24.3.0, ^25.0.0` | Verificar CI (el workflow de S-00.4 fija Node 22, dentro de rango) |
| `expo-router` | v6 → v7: Native Tabs estable, Colors API, transiciones Apple Zoom, `Stack.Toolbar`, SplitView experimental. `eas update` ahora **exige** flag `--environment` | Actualizar cualquier script/CI que llame `eas update` sin `--environment` (fallará) — hoy no hay ninguno en `.github/workflows/`, revisar si se añade antes de este salto |
| `react-native-screens` | Bump a `4.23.0`, cambios en presentación de modales y ciclo de vida de pantallas nativas | Probar navegación con modales (nota de `PaymentCard`) tras el upgrade |
| `firebase` (JS SDK) | Sin nota oficial nueva; el bug de `initializeAuth`+Hermes de la fila del salto 52→53 sigue sin versión de fix confirmada en las fuentes consultadas | Re-test obligatorio de auth/persistencia antes de continuar |
| `react-native-svg` | Issue abierto y sin resolver ([software-mansion/react-native-svg#2744](https://github.com/software-mansion/react-native-svg/issues/2744)) reportando crashes de svg 15.12.2 con RN 0.81; sin confirmación de si SDK 55/RN 0.83 lo arregla | Tratar como riesgo a validar manualmente (íconos del header, gráficos), no como hecho confirmado |
| `async-storage`, `react-native-linear-gradient`, `react-native-vector-icons`, `gesture-handler`, `safe-area-context`, `gifted-charts-core`, `@react-navigation/*` | Sin breaking change adicional confirmado para este salto | `expo install --fix` |

## Salto 55 → 56 — el salto de mayor riesgo del recorrido

| Librería/tema | Cambio relevante | Acción requerida |
| --- | --- | --- |
| Bridge / interop layer | RN 0.85 elimina por completo el Bridge legacy y la interop layer, sin shim de compatibilidad. **No confirmado textualmente en el changelog oficial de Expo SDK 56** — proviene de fuentes de comunidad ([ninetwothree.co](https://www.ninetwothree.co/blog/react-native-0-85-bridge-removal)) consistentes con lo que Expo dijo en SDK 54/55 sobre el calendario de remoción | **Auditar cada librería nativa que no sea 100% Fabric/TurboModule antes de este salto.** Candidato #1: `react-native-linear-gradient` (sin versión estable con soporte Fabric confirmado a la fecha de esta investigación — ver [issue #622](https://github.com/react-native-linear-gradient/react-native-linear-gradient/issues/622)) |
| **`@react-navigation/native`, `@react-navigation/bottom-tabs`** | **Breaking change confirmado y documentado por Expo**: Expo Router v56 se desacopla de React Navigation; `expo-router` deja de depender de `@react-navigation/*`, y el código de aplicación ya no puede importar directamente de esos paquetes | Correr `npx expo-codemod sdk-56-expo-router-react-navigation-replace src`, o reemplazar imports manualmente por `expo-router/react-navigation`. Expo promete capa de compatibilidad "por al menos un ciclo de release", no permanente. **Sin confirmación específica de la ruta de reemplazo para `@react-navigation/bottom-tabs`** (solo se documentó `@react-navigation/native`) — verificar la guía vigente al momento del salto. Directamente relevante para **ADR-0001**: la app usa React Navigation como fuente de verdad de rutas, así que este salto exige releer esa ADR, no solo actualizar versiones |
| `react-native-vector-icons` + `@expo/vector-icons` | `@expo/vector-icons` deja de ser dependencia de `expo`; ambos paquetes deben migrarse a `@react-native-vector-icons/*` por familia (`react-native-vector-icons` deprecada en npm desde 10.3.0) | Correr `npx @react-native-vector-icons/codemod` (detecta tener ambos paquetes instalados). Resuelve de paso la redundancia ya señalada en U-00.2 |
| `react-native-webview` | `@expo/dom-webview` reemplaza a `react-native-webview` como default, **solo para componentes DOM** (`"use dom"`) | Bajo riesgo: el proyecto no usa DOM components (no encontrado en la auditoría) |
| `react-native-reanimated` | Regresión de memoria **documentada oficialmente por Expo**: 25–30% más uso de memoria con Hermes V1, por cambio de Hermes en RN 0.85 | Monitorear memoria en dispositivo real tras el upgrade; sin fix disponible según el changelog oficial |
| `firebase` (JS SDK) | Sin nota oficial nueva encontrada; el bug de auth persiste como riesgo heredado | Re-test |
| `react-native-screens` | Soporte experimental de Stack v5 | Opcional, no bloqueante |

## Salto 56 → 57

| Librería/tema | Cambio relevante | Acción requerida |
| --- | --- | --- |
| React Native | 0.85 → 0.86, **explícitamente sin breaking changes** según el changelog oficial | Upgrade de bajo riesgo — un solo `npx expo install expo@latest --fix` según Expo |
| `react-native-reanimated` | Bump 4.3 → 4.5; la regresión de memoria de Hermes V1 **sigue presente** según el changelog, "incluso sin uso activo" | Sin acción de código; seguir monitoreando memoria |
| `react-native-worklets` | Bump 0.8 → 0.10 | Automático vía `expo install --fix` |
| `react-native-gesture-handler` | Bump 2.31 → 2.32. Gesture Handler v3 (API basada en hooks, rediseño para New Architecture) **no está incluida en SDK 57** | Ninguna acción ahora; anticipar v3 en un SDK futuro fuera de este PR |
| `expo-router` | Mejoras menores (`Stack.Toolbar.Badge`) | Ninguna |
| Node.js (tooling) | No especificado en el changelog oficial revisado | No confirmado — asumir el mismo piso que SDK 56 (20.19.4) hasta verificar en el momento del salto |
| `firebase`, `svg`, `async-storage`, `linear-gradient`, `vector-icons`, `screens`, `safe-area-context`, `react-navigation`/`expo-router` | Sin cambios nuevos documentados en el changelog oficial de SDK 57 | Validar que las migraciones de 55→56 sigan estables |

**Actualización S-01.6 (2026-08-11) — salto 56→57 ejecutado, el de menor
riesgo del recorrido según Expo, confirmado en la práctica**: `npx expo
install expo@^57.0.0` resolvió limpio sin `--legacy-peer-deps`, pero el
`npx expo install --fix` posterior sí lo necesitó — conflicto real de
`ERESOLVE` entre `react-native@0.86.2` (recién declarado en `package.json`) y
`@react-native/jest-preset@0.86.2` (peer dependency exacta) mientras
`react-native@0.85.3` seguía físicamente instalado a mitad de la transición;
resuelto con `npm install --legacy-peer-deps`, mismo patrón que S-01.2/S-01.3.
Fuera de eso, **sin sorpresas**: `tsc`, `lint:ci`, `test:ci` (18/18, 75/75) y
`expo export --platform android` quedaron en verde sin ningún cambio de
código — la única sesión de salto de todo PR-01 que no requirió ni un fix de
producto ni un fix de toolchain. `expo-doctor` pasó de 21/21 a 20/20 checks
(un check se consolidó/retiró en la versión de `expo-doctor` de SDK 57, no
una regresión). Smoke test en dispositivo real: cuatro tabs, reportes con
gráficos (`gifted-charts`/`svg` bajo Reanimated 4.5.1/worklets 0.10.1) y CRUD
completo de transacción (crear + eliminar), todo sin regresiones. La
regresión de memoria de Reanimated con Hermes V1 (heredada de S-01.5) sigue
sin medirse — mismo riesgo aceptado, no bloqueante.

## Resumen de riesgos del recorrido completo

1. **El salto 55 → 56 es, con diferencia, el más disruptivo**, por tres motivos
   acumulados en el mismo punto: (a) posible eliminación de la interop layer de
   New Architecture sin red de seguridad para módulos no-Fabric —
   `react-native-linear-gradient` es el sospechoso principal—; (b) el
   desacople **confirmado** de Expo Router respecto a React Navigation, que
   rompe cualquier import directo de `@react-navigation/*` (afecta
   directamente a `src/navigation/index.tsx` y `bottomTab/index.tsx`, y exige
   releer `ADR-0001` en esa sesión); y (c) regresión de memoria de Reanimated
   reconocida oficialmente por Expo.
2. **El salto 52 → 53 es el segundo punto de mayor riesgo**, por el bug de
   `firebase` + Hermes + `initializeAuth()` — exactamente el patrón que usa
   `src/database/index.ts` con `getReactNativePersistence`. Ningún issue
   consultado confirma fix a la fecha de esta investigación.
3. **Deuda técnica que conviene resolver *antes* de llegar al salto 55→56, no
   durante**: la redundancia `react-native-linear-gradient` vs
   `expo-linear-gradient` (ya instalada) y `react-native-vector-icons` vs
   `@expo/vector-icons` (ya instalada). Ambas terminan forzando una migración
   de todos modos — Fabric la primera, el codemod de paquetes con ámbito la
   segunda —, así que resolverlas antes reduce cuántas variables cambian a la
   vez en el salto más peligroso. **Fuera de alcance de S-01.1** (sesión de
   documentación, no de código); candidato explícito para evaluar como parte
   de S-01.4 o S-01.5 (antes de llegar a 55→56), a decidir en esa sesión.
4. **`@react-native-async-storage/async-storage`**: fijar `2.2.0` en el salto
   53→54, evitando `1.24.x` (conflictos con New Architecture) y `3.x`
   (reportado incompatible con SDK 54+).
5. **El salto 56 → 57 es, según el propio Expo, el de menor riesgo.**

## Puntos donde la investigación no encontró información confiable

No tomar como definitivo sin re-verificar en el momento del salto correspondiente:

- Número de versión exacto de `react-native-reanimated`/`react-native-svg`
  bundleado por cada SDK entre 52 y 55 (solo hay confirmada la tabla general
  de compatibilidad de Reanimated).
- Si la eliminación del Bridge/interop layer en RN 0.85 está confirmada por
  fuente primaria de React Native/Expo, o solo por blogs de comunidad.
- Ruta de reemplazo específica de `@react-navigation/bottom-tabs` en el
  desacople de Expo Router v56 (solo se documentó la de
  `@react-navigation/native`).
- Mínimo de Node.js exacto para SDK 57.
- Si el crash de `firebase` JS SDK con `initializeAuth()`+Hermes ya tiene
  versión de fix — los issues consultados seguían abiertos al momento del
  reporte.

## Fuentes consultadas

- [Expo SDK 52 changelog](https://expo.dev/changelog/2024-11-12-sdk-52)
- [Expo SDK 53 changelog](https://expo.dev/changelog/sdk-53)
- [Expo SDK 54 changelog](https://expo.dev/changelog/sdk-54)
- [Expo SDK 55 changelog](https://expo.dev/changelog/sdk-55)
- [Expo SDK 56 changelog](https://expo.dev/changelog/sdk-56)
- [Expo SDK 57 changelog](https://expo.dev/changelog/sdk-57)
- [Upgrading to Expo SDK 52 — Expo blog](https://expo.dev/blog/upgrading-to-expo-sdk-52)
- [Expo Router v56: Decoupling from React Navigation — Expo blog](https://expo.dev/blog/expo-router-v56-decoupling-from-react-navigation)
- [React Native Reanimated — Compatibility table](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/)
- [Migrating from Reanimated 3.x to 4.x](https://docs.swmansion.com/react-native-reanimated/docs/guides/migration-from-3.x/)
- [firebase-js-sdk#9020 — initializeAuth crashes on Hermes](https://github.com/firebase/firebase-js-sdk/issues/9020)
- [expo/expo#36496 — Firebase Auth "Component auth has not been registered yet"](https://github.com/expo/expo/issues/36496)
- [expo/expo#43757 — async-storage incompatible with SDK 54+](https://github.com/expo/expo/issues/43757)
- [expo/expo#33315 — Expo forces async-storage to v1.23.1](https://github.com/expo/expo/issues/33315)
- [react-native-linear-gradient#622 — not Fabric compatible](https://github.com/react-native-linear-gradient/react-native-linear-gradient/issues/622)
- [react-native-linear-gradient releases](https://github.com/react-native-linear-gradient/react-native-linear-gradient/releases)
- [react-native-vector-icons MIGRATION.md](https://github.com/oblador/react-native-vector-icons/blob/master/MIGRATION.md)
- [react-native-svg#2744 — RN 0.81 incompatibility](https://github.com/software-mansion/react-native-svg/issues/2744)
- [react-native-gifted-charts#1101 — New Architecture warning](https://github.com/Abhinandan-Kushwaha/react-native-gifted-charts/issues/1101)
- [React Native 0.85: What the Bridge Removal Means for Your App](https://www.ninetwothree.co/blog/react-native-0-85-bridge-removal)
- [React Native New Architecture — Freezing the Legacy Architecture discussion](https://github.com/reactwg/react-native-new-architecture/discussions/290)
- [Introducing Gesture Handler 3.0](https://swmansion.com/blog/introducing-gesture-handler-3-0-hook-based-api-deeper-reanimated-integration-more-9185b0c8e305/)
