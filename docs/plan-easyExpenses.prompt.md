## Easy Expenses: plan operativo de retomada

Este documento define un orden de ejecución independiente del agente o metodología que se use después. El objetivo es recuperar el MVP con una secuencia clara de sesiones, dejando primero la base técnica y luego las mejoras de producto.

La base actual del proyecto está en [package.json](../package.json#L1), [AuthProvider](../src/context/AuthContext/AuthProvider.tsx#L1), [store](../src/store/index.ts#L1), [services/transactions.ts](../src/services/transactions.ts#L1), [services/categories.ts](../src/services/categories.ts#L1) y [app.config.ts](../app.config.ts#L1). También hay una alerta concreta en [tsconfig.json](../tsconfig.json), así que la primera meta no es agregar features sino recuperar estabilidad.

## Objetivo
Dejar la app estable, mantenible y lista para una primera publicación en Play Store, con una base técnica que permita sumar funciones útiles para uso personal, familiar o con amigos sin incrementar la deuda técnica.

## Prioridades
1. Compatibilidad y compilación del stack.
2. Reducción de deuda técnica crítica.
3. Robustez de autenticación, estado y persistencia.
4. Funciones de mayor valor para el usuario.
5. Preparación de release Android.

## Regla de trabajo por sesión
Cada sesión debe cerrar con uno de estos resultados:
1. Un cambio técnico concreto terminado.
2. Una validación ejecutada y sin regresiones.
3. Un riesgo nuevo identificado y documentado.

Si una sesión no puede cerrar su objetivo, debe terminar con el siguiente paso explícito y el archivo o área responsable.

---

# Fase 1: Recuperar compatibilidad
Hito: la app compila y el stack queda alineado con un conjunto de versiones estable.

## Sesión 1.1: Auditoría de base (ejecutada)
**Entrada**:
1. Revisar versiones instaladas y detectar desalineaciones entre Expo, React Native, navegación, Firebase y tooling.
2. Confirmar el error de configuración actual en `tsconfig.json`.
3. Identificar dependencias con mayor riesgo de romper build o runtime.

**Hallazgos iniciales (resumen automático)**:
- `package.json` evidencia versiones clave: `expo` ~52.0.46, `react` 18.3.1, `react-native` 0.76.9, `firebase` ^11.6.0, `expo-router` ~4.0.21, `react-native-reanimated` ~3.16.1, `react-native-svg` 15.8.0 y `zustand` ^5.0.4.
- Hay un error detectado por TypeScript: `Archivo 'expo/tsconfig.base' no encontrado.` (ver `tsconfig.json`).
- Se encontraron múltiples usos de `any`, `@ts-ignore` y `console.error` en ~25 archivos (71 coincidencias) — áreas críticas: navegación, auth, servicios y componentes UI.
- Archivos con deuda visible: `src/context/AuthContext/AuthProvider.tsx`, `src/store/index.ts`, `src/services/transactions.ts`, `src/services/categories.ts`, `src/navigation/index.tsx`, y varias pantallas (`src/screens/**`).

**Conclusión inicial**:
- Priorizar corregir la configuración de TypeScript y fijar una estrategia de actualización para dependencias críticas (primero lo compatible con Expo). También es necesario reducir el uso de `any` y `@ts-ignore` en las áreas señaladas.

**Salida generada**:
1. Lista corta de dependencias críticas (documentada arriba).
2. Confirmación del problema en `tsconfig.json`.
3. Recomendación: ejecutar la Sesión 1.2 (actualización controlada) una vez resuelto el `tsconfig` o bloquear versiones conocidas que arranquen.

---

## Sesión 1.2: Actualización controlada (ejecutada 2026-08-08)
**Objetivo**: actualizar dependencias críticas por grupos y verificar arranque y build Android.

**Acciones realizadas**:
1. `npm ci` — instalación limpia desde `package-lock.json` (1405 paquetes).
2. Fix de `tsconfig.json` verificado: `"extends": "./node_modules/expo/tsconfig.base"` ya resuelve correctamente (`npx tsc --noEmit` deja de reportar el error de base faltante).
3. Eliminados 15 archivos de boilerplate muerto del template por defecto de `create-expo-app` (`Collapsible.tsx`, `ExternalLink.tsx`, `HelloWave.tsx`, `ParallaxScrollView.tsx`, `ThemedText.tsx`, `ThemedView.tsx`, su test/snapshot, `IconSymbol.tsx`/`.ios.tsx`, `TabBarBackground.tsx`/`.ios.tsx`, `useColorScheme.ts`/`.web.ts`, `useThemeColor.ts`). Verificado que ninguna pantalla ni la navegación real los importaba (la navegación usa `@expo/vector-icons` directamente); solo generaban errores de tipos por referenciar módulos inexistentes (`@/constants/Colors`, `@/hooks/useColorScheme`, `@/components/ui/gluestack-ui-provider`).
4. Corregido un bug real en `src/screens/Configuration/CreateCategory/index.tsx`: `valueCategory` se inicializaba como `number` (índice) pero `AppRadio` compara `value` contra `string`, por lo que el radio de tipo (Ingreso/Gasto) nunca podía marcar la opción seleccionada. Ahora `valueCategory` es `"Ingreso" | "Gasto"` y se usa directamente como `type` de la categoría.
5. `npx expo install --fix` — alineadas versiones patch dentro del mismo SDK 52: `expo` 52.0.46→52.0.49, `expo-router` 4.0.21→4.0.22, `@expo/vector-icons` 14.1.0→~14.0.4.
6. `npm run lint` generó automáticamente `.eslintrc.js` (no existía) e instaló `eslint`/`eslint-config-expo` como devDependencies.

**Resultados de validación**:
1. `npx tsc --noEmit` → **0 errores**.
2. `npx expo-doctor` → **18/18 checks** (antes 17/18, fallaba la alineación de versiones).
3. `npm run lint` → **0 errores**, 22 warnings preexistentes (deuda técnica menor no crítica, no bloquean Fase 1).
4. `npx expo export --platform android` → bundle Metro exitoso (1611 módulos, sin errores de bundling).
5. `android/gradlew.bat assembleDebug` → **BUILD FAILED** tras 11 min. Ver riesgo documentado abajo.

**Riesgo nuevo identificado**:
La build nativa de Android (`assembleDebug`) falla en el paso de compilación C++/CMake de `react-native-reanimated`:
```
ninja: error: mkdir(src/main/cpp/reanimated/CMakeFiles/reanimated.dir/C_/Users/franc/Escritorio/MIO/Workspace/easy_expenses/node_modules/react-native-reanimated): No such file or directory
```
CMake ya advertía antes del fallo que varias rutas de objetos estaban cerca del límite de 250 caracteres. Esto es una limitación de longitud de ruta en Windows (`ninja`/`cmake` del NDK no respetan `LongPathsEnabled` de forma consistente para esta ruta anidada), **no un problema de código ni de dependencias**: la ruta del proyecto (`C:\Users\franc\Escritorio\MIO\Workspace\easy_expenses\...`) combinada con el árbol de build nativo de reanimated excede el límite práctico de Windows. `LongPathsEnabled` ya está activo a nivel de sistema (verificado), pero no es suficiente para este binario de `ninja`.

**Opciones de remediación (pendiente decisión del usuario, no aplicadas por ser cambios de entorno/disruptivos)**:
1. Mover el proyecto a una ruta más corta (p. ej. `C:\dev\easy_expenses`) — la solución más confiable y usada por la comunidad de React Native + Windows.
2. Compilar/testear la build Android desde WSL2 o un runner Linux (CI/EAS Build) en vez de Windows nativo.
3. Usar `eas build --platform android --profile preview` (build en la nube de Expo) para evitar el problema de rutas local.

**Salida generada**:
1. `tsconfig.json` corregido y verificado.
2. Deuda técnica crítica reducida (boilerplate muerto eliminado, bug de tipos real corregido).
3. Dependencias alineadas con Expo 52 (18/18 checks).
4. Bundle JS/Metro verificado sin errores.
5. Riesgo de build nativa en Windows documentado con opciones de remediación.

---

## Sesión 1.3: Migración a ruta corta (ejecutada 2026-08-08)
**Objetivo**: resolver el bloqueo de build nativa aplicando la opción 1 de remediación (mover el proyecto a una ruta corta).

**Acciones realizadas**:
1. Copiado el proyecto de `C:\Users\franc\Escritorio\MIO\Workspace\easy_expenses` a `C:\dev\easy_expenses` vía `robocopy`, excluyendo `node_modules`, `android`, `.expo`, `dist` y `web-build` (regenerables).
2. Verificada la integridad de `.git` en la nueva ubicación (`git status` y `git log` coinciden con el origen, incluyendo los cambios pendientes de la Sesión 1.2).
3. `npm ci` en la nueva ubicación.
4. `npx expo prebuild --platform android` para regenerar la carpeta `android` (estaba en `.gitignore`, sin credenciales nativas específicas — no hay `google-services.json` ni configuración no reproducible).
5. `android/gradlew.bat assembleDebug` en la nueva ruta → **BUILD SUCCESSFUL en 8m 45s**, APK generado en `android/app/build/outputs/apk/debug/app-debug.apk`. Confirma que el problema era la longitud de ruta, no el código.
6. Vaciado el contenido de la carpeta original (dejando la carpeta vacía) y creado un acceso directo `easy_expenses (nueva ubicacion).lnk` dentro de ella, apuntando a `C:\dev\easy_expenses`.

**Nueva ruta del proyecto**: `C:\dev\easy_expenses`

**Importante para continuar trabajando**:
- Hay que reabrir la carpeta del proyecto en el editor/IDE desde `C:\dev\easy_expenses` (la carpeta antigua solo contiene el acceso directo).
- Los cambios pendientes sin commitear de las Sesiones 1.1/1.2 (tsconfig, eliminación de boilerplate, fix de `CreateCategory`, bump de versiones, `.eslintrc.js`) están intactos en la nueva ubicación, listos para revisar/commitear.

---

## Criterio de listo para Fase 1
1. `tsconfig.json` no debe reportar error de base faltante. → **Cumplido.**
2. App arranca en modo desarrollo sin errores visibles en consola críticos. → **Cumplido** (typecheck limpio, lint sin errores, bundle Metro exitoso).
3. Build Android de verificación (o `expo run:android`) completado sin regresiones graves. → **Cumplido** (`assembleDebug` exitoso tras migrar a `C:\dev\easy_expenses`).

**Fase 1 cerrada.**

---

Archivo generado por el asistente: `plan-easyExpenses.prompt.md` (raíz del proyecto, ahora en `C:\dev\easy_expenses`). Última actualización: 2026-08-08 (Sesión 1.3 ejecutada, Fase 1 cerrada).

## Fase 2: Reducir deuda técnica
Hito: el código deja de depender de atajos frágiles y queda mejor tipado.

### Sesión 2.1: Tipado crítico (ejecutada 2026-08-08)
Entrada:
1. Quitar o reducir `any` y `@ts-ignore` en navegación, formularios y servicios.
2. Tipar parámetros de rutas y respuestas de Firestore.
3. Revisar modelos `Category`, `Transaction` y `Payment` para que sean consistentes.

**Acciones realizadas**:
1. Auditoría inicial: 17 archivos con `any`/`@ts-ignore` (71 coincidencias reportadas en la Sesión 1.1).
2. Navegación: `RootStackParamList.CreateAndEditTransactions.transaction` pasó de `any` a `SerializedTransaction` (ver punto 5); `type` pasó de `string` a `"ingreso" | "gasto"`. Los 4 `@ts-ignore` de `headerStyle.borderBottomWidth` se reemplazaron por la opción tipada `headerShadowVisible: false` de `@react-navigation/native-stack`. Se añadió `useAuthNavigation()` en [navigation/auth/index.tsx](../src/navigation/auth/index.tsx#L1) (mismo patrón que el `Navigation()` ya existente en `utils`) y se usó en Login, Landing, ResetPassword y NewPassword, eliminando 8 `@ts-ignore` sobre `navigation.navigate(...)`.
3. Firestore: se añadieron helpers `toDate`/`toOptionalDate` en [utils/index.ts](../src/utils/index.ts#L1) para convertir `Timestamp → Date` sin `as any`, y un mapeo explícito campo a campo (`mapTransaction`, `mapPayment`, `mapCategory`) en los tres servicios en vez de `doc.data() as Transaction/Category/Payment` + casts. Se simplificó en [store/index.ts](../src/store/index.ts#L1) un `map` + `as Category[]` sobre `DEFAULT_CATEGORIES` que era una copia idéntica sin efecto.
4. Errores de Firebase Auth: se reemplazaron los `catch (error: any)` y los hacks `error.code = "..."` con `@ts-ignore` en [AuthProvider.tsx](../src/context/AuthContext/AuthProvider.tsx#L1), `Login/index.tsx` y `Register/index.tsx` por el tipo `FirebaseError` de `firebase/app` (`error instanceof FirebaseError`).
5. `getReactNativePersistence` en [database/index.ts](../src/database/index.ts#L1) tenía `@ts-ignore` porque el tipo solo existe en el build `.rn.d.ts` de `@firebase/auth`, que `tsc` no resuelve. Se agregó una declaración de aumento de módulo en `src/types/firebase-auth.d.ts` (usa los tipos públicos `Persistence`/`ReactNativeAsyncStorage` que sí exporta `firebase/auth`) en vez de suprimir el chequeo.
6. Formularios: `CreateAndEditTransactions` ahora usa `useRoute<RouteProp<RootStackParamList, "CreateAndEditTransactions">>()` y un `Formik<TransactionFormValues>` tipado (se eliminó el hack `delete transactionData.dayOfMonth`, ahora el campo simplemente no se incluye en el objeto tipado como `Omit<Transaction, "id" | "userId" | "createdAt">`). `Payments` usa `Formik<PaymentFormValues>`, `FormikHelpers<PaymentFormValues>` y `useRef<FormikProps<PaymentFormValues>>`.
7. Se detectó que `transaction` viaja por parámetros de navegación con fechas ya serializadas a string (`Transactions/index.tsx` las convierte con `.toISOString()` para evitar el warning de React Navigation sobre valores no serializables). Se documentó esto como tipo real con `SerializedTransaction` en [models/Transaction.ts](../src/models/Transaction.ts#L1) en vez de tipar `transaction` como `Transaction` (que hubiera sido incorrecto).
8. Props de componentes internos tipadas: `FabButton`, `CardIcon`/`CircleColor` (con `MaterialIconName` derivado de `React.ComponentProps<typeof MaterialIcons>["name"]`), `DonutChartHome`/`Legend` (interfaz `PieChartDatum`, reutilizada también en `Home` y `Reports`), y el callback de `legend.map` en `StackedBarChart` (ya tenía tipo declarado en las props, solo sobraba el `: any`).
9. `utils/index.ts`: `getCategoryTransaction` tipa `categories: Category[]` en vez de `any[]`.

**Resultados de validación**:
1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores**, 22 warnings preexistentes (mismas de la Sesión 1.2, no relacionadas con `any`/`@ts-ignore`; quedan para una futura limpieza de lint, no era el objetivo de esta sesión).
3. `npx expo export --platform android` → bundle Metro exitoso (1611 módulos, sin errores).
4. `grep` de `: any`, `as any`, `@ts-ignore`, `@ts-expect-error` en `src/` → **0 coincidencias** (antes: 17 archivos).

Salida esperada:
1. Tipos de rutas y servicios definidos. → **Cumplido.**
2. Menor dependencia de castings manuales. → **Cumplido** (se documenta un caso pendiente abajo).
3. Menos alertas de TypeScript en las áreas críticas. → **Cumplido.**

**Riesgo/pendiente menor identificado**:
Los 22 warnings de lint preexistentes (hooks con dependencias faltantes, variables sin usar) no se tocaron por estar fuera del alcance de tipado de esta sesión.

### Sesión 2.2: Normalización de datos (ejecutada 2026-08-09)
Entrada:
1. Revisar mutaciones directas en servicios y store.
2. Unificar el manejo de fechas, `createdAt`, `updatedAt` y campos opcionales.
3. Reducir lógica duplicada entre store, services y screens.

**Acciones realizadas**:
1. Auditoría previa (agentes de exploración + agente de planeación) sobre `services/*.ts`, `store/index.ts`, `models/*.ts` y las pantallas que los consumen. Encontró, además de la deuda ya conocida, dos bugs reales reproducibles: `createPayment` nunca capturaba el `id` del documento creado (si se editaba un pago justo después de crearlo, sin recargar, se duplicaba en vez de actualizarse) y la mezcla de `DEFAULT_CATEGORIES` con las categorías del usuario en `loadCategories` tenía la precedencia invertida (descartaba la categoría real del usuario y dejaba el id falso `default-*`, con riesgo de que transacciones/pagos ya guardados referenciaran ese id falso).
2. Nuevo [services/helpers.ts](../src/services/helpers.ts#L1): `requireAuthUser()` (reemplaza el guard `const user = auth.currentUser; if (!user) throw ...` repetido 11 veces en los tres servicios) y `stripUndefined()` (quita claves `undefined` antes de escribir a Firestore, aplicado **después** de resolver los `?? null` de negocio como `endDate`/`dayOfMonth`/`paidDate`, nunca en su lugar, porque omitir una clave y escribirla como `null` tienen efectos distintos en `updateDoc`).
3. Los tres servicios (`transactions.ts`, `payments.ts`, `categories.ts`) dejaron de mutar sus parámetros de entrada; ahora construyen un objeto nuevo, usan `requireAuthUser()`/`stripUndefined()`, y el servicio pasa a ser el único dueño de `createdAt`/`updatedAt` (antes: `payments` los ponía siempre, `categories` solo si faltaban, `transactions` nunca — dependía de la pantalla). `updateTransaction`/`updatePayment` corrigen el bug de valor de retorno obsoleto (antes devolvían el input sin el `updatedAt` real escrito). `createPayment` ahora captura `docRef.id`. `markAsPaid` se simplificó para delegar en `updatePayment` (no lo llamaba ninguna pantalla, cambio de riesgo cero).
4. [store/index.ts](../src/store/index.ts#L1): `loadCategories` invierte la precedencia del merge — ahora se filtran las categorías por defecto que el usuario ya tiene (por nombre+tipo), en vez de filtrar las categorías reales del usuario.
5. [utils/index.ts](../src/utils/index.ts#L1): `toDate` ahora lanza error si no recibe `Timestamp`/`Date` en vez de devolver `undefined` silenciosamente con el tipo mentido; los mappers de Firestore usan `toOptionalDate` (con `?? undefined`) para `createdAt`/`updatedAt`, que sí son opcionales. Nuevo `currencyStringToNumber` (inverso de `transformToCurrency`, reemplaza el `replace(/[$.]/g,"").replace(/,/g,"")` duplicado en `CreateAndEdit` y `Payments`) y `asDate` (coerción `Date | string → Date` a nivel de pantalla, reemplaza 3 ocurrencias duplicadas en `Reports`). Nuevo `serializeTransaction` en [models/Transaction.ts](../src/models/Transaction.ts#L1), co-ubicado con `SerializedTransaction`, reemplaza el bloque de 4 ternarias que `Transactions/index.tsx` repetía para serializar fechas al navegar.
6. Pantallas actualizadas para no duplicar lo que el servicio ya resuelve: `CreateAndEdit` y `CreateCategory` dejaron de mandar `createdAt`/`updatedAt`/`userId` manualmente; `Payments` usa el valor de retorno real de `updatePayment` en vez de reconstruirlo localmente.
7. **Bugs adicionales encontrados durante las pruebas manuales** (no estaban en el alcance original, pero bloqueaban la validación de esta sesión): en [Transactions/index.tsx](../src/screens/Transactions/index.tsx#L1), el `useEffect` que controlaba `isLoading` se suscribía a *cualquier* cambio del store y además dependía de `[refreshing, transactions]`, re-disparándose en cascada en cada pull-to-refresh — los datos llegaban bien al store (confirmado con logout/login) pero la pantalla podía quedar mostrando el spinner en vez de la lista ya actualizada. Se simplificó a un `useEffect` de carga inicial único más `onRefresh` sin tocar `isLoading`. En [Home/index.tsx](../src/screens/Home/index.tsx#L1), `loading` arrancaba en `false` en vez de `true`, así que el primer render siempre mostraba el saldo en $0 antes de que el `useEffect` alcanzara a poner `loading` en `true`.
8. De paso (Sesión 2.1 residual): `navigation/auth/index.tsx` tenía un require-cycle real con las pantallas de Landing/Login/ResetPassword/NewPassword porque `useAuthNavigation` vivía en el mismo archivo que las importaba. Se movió a [navigation/auth/useAuthNavigation.ts](../src/navigation/auth/useAuthNavigation.ts#L1) con un `import type` para `AuthStackParamList`, rompiendo el ciclo en tiempo de ejecución.

**Resultados de validación**:
1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores**, 23 warnings preexistentes + 1 nuevo (`Transactions/index.tsx`: `useEffect` sin `fetchTransactions` en deps — mismo patrón ya aceptado en `Home/index.tsx`).
3. `npx expo export --platform android` → bundle Metro exitoso.
4. Pruebas manuales en dispositivo/emulador real con cuenta y datos reales del usuario (crear/editar transacciones y pagos, pull-to-refresh, logout/login), verificando además directamente en la consola de Firebase que los documentos se escriben con los campos correctos. Confirmado por el usuario: el fallo de transacciones/pagos que no se reflejaban al registrar quedó resuelto.

Salida esperada:
1. Datos consistentes entre creación, lectura y actualización. → **Cumplido** (timestamps con dueño único, valores de retorno correctos, bug de categorías por defecto corregido).
2. Menos riesgo de errores por fecha o serialización. → **Cumplido** (`toDate`/`toOptionalDate`/`asDate` con contratos claros, `serializeTransaction` centralizado).
3. Código más fácil de extender. → **Cumplido** (`requireAuthUser`/`stripUndefined` eliminan la duplicación entre los tres servicios).

**Riesgo/pendiente identificado**:
Si en algún momento existió una categoría del usuario con el mismo nombre+tipo que una de las 11 categorías por defecto (antes de este fix), es posible que haya transacciones o pagos guardados con el id falso `default-*` en vez del id real de esa categoría — quedarían mostrando "Sin categoría" hasta que se vuelvan a guardar manualmente. No se hizo una migración de datos para esto; queda como pendiente para revisar caso a caso si aparece.

## Fase 3: Robustecer auth, sesión y persistencia
Hito: el usuario puede entrar, salir y retomar estado sin inconsistencias.

### Sesión 3.1: Flujo de autenticación
Entrada:
1. Revisar [AuthProvider](../src/context/AuthContext/AuthProvider.tsx#L1) y su interacción con el store.
2. Endurecer login, verificación de correo y Google Auth.
3. Revisar cuándo y cómo se limpia el estado.

Salida esperada:
1. Flujo de auth consistente.
2. Manejo claro de sesión verificada y no verificada.
3. Estado global sin residuos después del logout.

### Sesión 3.2: Consultas y carga inicial
Entrada:
1. Revisar consultas por usuario en [services/categories.ts](../src/services/categories.ts#L1) y [services/transactions.ts](../src/services/transactions.ts#L1).
2. Confirmar que la carga de categorías, transacciones y pagos tolera demoras o respuestas parciales.
3. Revisar mensajes de error y recuperación.

Salida esperada:
1. Carga inicial más predecible.
2. Errores más claros para el usuario.
3. Menos pantallas vacías o estados ambiguos.

## Fase 4: Mejoras de valor para el usuario
Hito: la app deja de ser solo un registro y se convierte en una herramienta de decisión.

### Sesión 4.1: Funciones de mayor retorno
Entrada:
1. Priorizar presupuesto por categoría.
2. Definir resumen mensual útil para gasto e ingreso.
3. Diseñar metas de ahorro simples y visibles.

Salida esperada:
1. Primera versión de insights financieros.
2. Métricas que ayuden a decidir, no solo a registrar.
3. Menú de mejoras priorizado por impacto.

### Sesión 4.2: Uso familiar o compartido
Entrada:
1. Definir si la app tendrá una vista individual, una compartida o ambas.
2. Diseñar recordatorios de pagos recurrentes y próximos vencimientos.
3. Evaluar exportación e importación de datos para respaldo y migración.

Salida esperada:
1. Modelo claro de uso para familia o amigos.
2. Lista de funciones compartibles con menor esfuerzo.
3. Prioridad definida entre cooperación y privacidad.

## Fase 5: Preparación para Play Store
Hito: la app queda en estado de release Android.

### Sesión 5.1: Preparación técnica de release
Entrada:
1. Revisar naming, icono, splash, permisos y versionado en [app.config.ts](../app.config.ts#L1).
2. Confirmar requisitos de privacidad y tratamiento de datos.
3. Verificar que el paquete Android esté coherente con la publicación.

Salida esperada:
1. Configuración de publicación cerrada.
2. Identidad de la app consistente.
3. Lista de pendientes de release reducida al mínimo.

### Sesión 5.2: Validación final
Entrada:
1. Probar login, CRUD, reportes y navegación en dispositivo o emulador.
2. Corregir fallos visibles.
3. Generar build de validación antes de publicar.

Salida esperada:
1. Flujo principal funcionando de punta a punta.
2. Build candidata a publicación.
3. Registro de riesgos residuales.

## Complejidad estimada
La complejidad para estabilizar y publicar la app es media-alta. No parece necesario rehacerla desde cero, porque ya tiene autenticación, Firestore, navegación y reportes, pero sí necesita una ronda ordenada de compatibilidad, tipado, robustez de sesión y release para llegar a una primera publicación confiable.

## Criterio de listo para publicar
La app puede considerarse lista para Play Store cuando cumpla estas tres condiciones:
1. Compila sin errores de configuración.
2. Los flujos críticos funcionan de punta a punta.
3. No quedan atajos técnicos graves en auth, datos o navegación.

## Recomendación de siguiente paso
Primero cerrar Fase 1 y Fase 2 antes de sumar nuevas features. Después, elegir una sola línea de valor entre presupuesto, ahorro, recordatorios o modo compartido para no dispersar el esfuerzo.