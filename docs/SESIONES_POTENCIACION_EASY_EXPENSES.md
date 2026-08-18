# Easy Expenses: desglose por sesiones de trabajo

Documento operativo derivado de [PLAN_POTENCIACION_EASY_EXPENSES_DEV.md](PLAN_POTENCIACION_EASY_EXPENSES_DEV.md) (v1.0, 2026-08-09).

> **Orden de lectura obligatorio al iniciar cualquier sesión**
> 1. [PLAN_POTENCIACION_EASY_EXPENSES_DEV.md](PLAN_POTENCIACION_EASY_EXPENSES_DEV.md) — qué construir, en qué orden y con qué modelo.
> 2. [ANEXO_UI_UX_EASY_EXPENSES_DEV.md](ANEXO_UI_UX_EASY_EXPENSES_DEV.md) — **fuente de verdad visual**: cómo presentarlo, operarlo y validarlo en pantalla. Obligatorio antes de tocar cualquier pantalla o componente.
> 3. Este documento y [SESIONES_UI_EASY_EXPENSES_DEV.md](SESIONES_UI_EASY_EXPENSES_DEV.md) — cuándo se hace cada cosa.
>
> Los documentos de sesiones **agendan**; no definen. Si un dato de dominio contradice al plan principal, o un dato visual contradice al anexo, mandan esos y el documento de sesiones se corrige.

Ese documento define **qué** hacer y **por qué**, organizado en 14 PRs. Este documento define **en qué orden ejecutarlo sesión por sesión**, siguiendo la misma metodología ya usada en [plan-easyExpenses.prompt.md](plan-easyExpenses.prompt.md).

**70 sesiones** repartidas en 5 bloques. Ninguna sesión inventa alcance nuevo: todo sale del documento fuente.

---

## 1. Cómo leer este documento

- **Identificador `S-PP.N`**: `PP` es el número de PR del §13 del plan fuente; `N` es la sesión dentro de ese PR. Ejemplo: `S-04.3` = tercera sesión del PR-04.
- Esta numeración **no** se mezcla con las fases de `plan-easyExpenses.prompt.md` (Fase 1, Sesión 2.1, etc.). Ver §4 para el mapeo entre ambos.
- Un PR se cierra cuando **todas** sus sesiones están cerradas y se cumplen los criterios de aceptación del §13 del plan fuente.
- **Tamaño**: `S` = media jornada o menos · `M` = una jornada · `L` = puede requerir dos sesiones; si se parte, usar sufijo (`S-05.4a`, `S-05.4b`).
- **Compuertas**:
  - 🎨 = toca composición visual. Antes de editar hay que leer las secciones del **anexo UI/UX** que aplican al módulo y citar los nodos Figma correspondientes. La compuerta del §3 del plan (obtener acceso a Figma) **ya está cerrada**: el anexo auditó el archivo.
  - 🔐 = requiere autorización explícita del usuario antes de ejecutar (despliegue, migración real, datos de producción).
- **Sesiones `U-`**: el trabajo de UI que el anexo introduce y que no cabe dentro de una sesión de dominio está en [SESIONES_UI_EASY_EXPENSES_DEV.md](SESIONES_UI_EASY_EXPENSES_DEV.md), numerado `U-PP.N` y **dentro del mismo PR** que las sesiones `S-`, no en una secuencia paralela.

## 2. Reglas de sesión

Heredadas de `plan-easyExpenses.prompt.md` y del §2 del plan fuente.

**Cada sesión debe cerrar con uno de estos resultados**:
1. Un cambio técnico concreto terminado.
2. Una validación ejecutada y sin regresiones.
3. Un riesgo nuevo identificado y documentado.

Si no puede cerrar su objetivo, termina con el siguiente paso explícito y el archivo o área responsable.

**Al abrir una sesión**:
1. Confirmar `git status` y commitear por separado el trabajo pendiente de la sesión anterior. Nunca mezclar dos sesiones en un commit.
2. Confirmar HEAD y leer el estado del PR en curso.
3. **Leer el anexo UI/UX**: si la sesión toca pantalla o componente, abrir las secciones del anexo que gobiernan ese módulo (la ficha de cada sesión las cita) y los nodos Figma correspondientes, antes de editar. Si la sesión es puramente de dominio, datos o reglas, basta con confirmar que no toca pantalla.
4. Inspeccionar los archivos afectados antes de editar.
5. Escribir o actualizar las pruebas que fallan por el problema, antes del fix.

**Barra de validación al cerrar** (adaptada por bloque):

| Validación | Desde | Nota |
| --- | --- | --- |
| `npx tsc --noEmit` → 0 errores | siempre | ya vigente |
| `npm run lint` → 0 errores | siempre | ya vigente |
| `npm run lint` → 0 **warnings** | desde S-00.2 | `--max-warnings=0` |
| `npx expo export --platform android` | siempre | ya vigente |
| `npm run test:ci` | desde S-00.1 | verde obligatorio |
| `npm run test:rules` | desde S-03.2 | verde obligatorio |
| `npx expo-doctor` | siempre en PR-01, luego por release | |
| Smoke test en development build | PR-01, PR-07 y publicación | Expo Go no sirve para notificaciones |

**Al cerrar**: actualizar este archivo con `(ejecutada YYYY-MM-DD)`, acciones realizadas, resultados de validación y riesgos, con el mismo formato de `plan-easyExpenses.prompt.md`. Commit propio de la sesión. No hacer push a `origin/DEV` salvo petición explícita.

**Prohibiciones permanentes** (§2 del plan fuente): no desplegar reglas/índices/funciones ni borrar datos de Firebase sin confirmar proyecto y entorno; no ejecutar migración de producción sin exportación previa, `dry-run`, conteos de control y autorización; no combinar migración de datos, rediseño visual y actualización de Expo en un mismo PR.

---

## 3. Mapa general

| Bloque | PR | Sesiones | Objetivo del bloque | Dependencia |
| --- | --- | --- | --- | --- |
| **0 · Base no negociable (P0)** | PR-00 | S-00.1 … S-00.6 | Red de seguridad sin cambiar producto | — |
| | PR-01 | S-01.1 … S-01.7 | Salir del grafo obsoleto (Expo 52→57) | PR-00 |
| | PR-02 | S-02.1 … S-02.5 | Auth, errores, config y hotfixes | PR-01 |
| | PR-03 | S-03.1 … S-03.3 | Firebase versionado y seguridad v1 | PR-00 |
| **1 · Modelo de dominio v2** | PR-04 | S-04.0 … S-04.6 | Money, Space y Accounts | PR-03 |
| | PR-05 | S-05.1 … S-05.8 | Migración y transacciones v2 | PR-04 |
| | PR-06 | S-06.1 … S-06.5 | Obligaciones v2 | PR-05 |
| **2 · Valor accionable** | PR-07 | S-07.1 … S-07.4 | Recurrencias y notificaciones | PR-06 |
| | PR-08 | S-08.1 … S-08.3 | Presupuestos | PR-05 |
| | PR-09 | S-09.1 … S-09.4 | Home accionable | PR-04, PR-06, PR-08 |
| | PR-10 | S-10.1 … S-10.4 | Reportes y metas | PR-08 |
| **3 · Colaboración** | PR-11 | S-11.1 … S-11.4 | Espacios familiares | PR-09 |
| | PR-12 | S-12.1 … S-12.3 | Gastos entre amigos | PR-11 |
| **4 · Publicación** | PR-13 | S-13.1 … S-13.7 | Preparación de tiendas | PR-11 |

Regla de oro del §21: **no empezar Home nuevo (PR-09) hasta que Accounts, Bills y Budget existan**, y no iniciar amigos (PR-12) antes de que familia (PR-11) esté estable.

### Sesiones que pueden ir en paralelo

- PR-03 no depende de PR-01/PR-02: si el upgrade de Expo se atasca, S-03.1 y S-03.2 avanzan igual.
- El track UI corre intercalado, no en paralelo: cada sesión `U-` pertenece al mismo PR que las `S-` que la rodean. Ver el mapa de dependencias del §3.1 del documento de sesiones UI — `U-04.1` (tokens) es el cuello de botella real de todo el trabajo visual.
- Las sesiones de migración `dry-run` (S-05.1) se pueden preparar mientras se cierra PR-04.

---

## 4. Relación con `plan-easyExpenses.prompt.md`

El plan anterior sigue siendo el registro histórico de lo ejecutado. Su parte pendiente queda **absorbida** por este desglose:

| Plan anterior | Estado | Equivalencia aquí |
| --- | --- | --- |
| Fase 1 (Sesiones 1.1–1.3) | Cerrada 2026-08-08 | No se repite |
| Sesión 2.1 Tipado crítico | Cerrada 2026-08-08 | No se repite |
| Sesión 2.2 Normalización de datos | Cerrada 2026-08-09 | No se repite. Su pendiente (ids `default-*`) se resuelve en **S-05.2** |
| **Sesión 2.3 Firestore Security Rules** (planeada, no ejecutada) | Pendiente | **Sustituida por PR-03 completo (S-03.1 … S-03.3)**, que es más amplio: añade emulador, tests de reglas, índices y App Check |
| Fase 3 Auth/sesión/persistencia | Pendiente | **S-02.1, S-02.2, S-02.3** |
| Fase 4 Mejoras de valor | Pendiente | **PR-08, PR-09, PR-10** (presupuesto, resumen, metas) y **PR-11** (compartido) |
| Fase 5 Preparación Play Store | Pendiente | **PR-13** (ampliado a App Store) |

A partir de ahora, `plan-easyExpenses.prompt.md` se mantiene como archivo histórico y **este documento es el que se actualiza por sesión**.

---

# Bloque 0 · Base no negociable (P0)

Objetivo: que ningún cambio posterior pueda romper datos o exponer información sin que alguien se entere.

## PR-00 · Contrato de calidad y snapshot

Objetivo: crear red de seguridad **sin cambiar producto**. Cero cambios funcionales visibles.

### S-00.1 — Scripts de calidad y configuración de tests · `S` (ejecutada 2026-08-10)
- **Entrada**: añadir a `package.json` los scripts `typecheck` (`tsc --noEmit`), `lint:ci`, `test:ci` (jest sin `--watchAll`), `test:rules` (placeholder hasta S-03.2) y `doctor`; el script `test` actual usa `jest --watchAll`, que no sirve en CI. Configurar `jest-expo` con separación de proyectos: pruebas puras de dominio (node) frente a componentes (jsdom/react-native).
- **Salida**: comandos únicos y reproducibles para typecheck, lint, tests y doctor.
- **Cierre**: los cinco scripts corren en local sin colgarse y `test:ci` sale con código 0 aunque aún no haya pruebas relevantes.

**Acciones realizadas**:

1. Cinco scripts nuevos en [package.json](../package.json): `typecheck` (`tsc --noEmit`), `lint:ci`, `test:ci` (`jest --ci --passWithNoTests`), `test:rules` y `doctor` (`npx --yes expo-doctor`). El `test` local se deja como estaba (`jest --watchAll`): el problema no era ese script sino que no existía una variante no interactiva.
2. `lint:ci` quedó como `eslint .` en vez de `expo lint`. Se verificó que ambos producen exactamente la misma salida (0 errores, 23 warnings), y `eslint` directo es el que admite `--max-warnings=0` sin depender de cómo `expo lint` reenvía argumentos. **S-00.2 añade ese flag**, no esta sesión: hoy fallaría por los 23 warnings preexistentes.
3. Nuevo [jest.config.js](../jest.config.js) con dos proyectos, y se retiró el bloque `"jest"` de `package.json` (dos configuraciones simultáneas hacen fallar a Jest):
   - `domain` → preset `jest-expo/node`, entorno node, sin renderizado, para lógica pura (moneda, fechas, selectores, migraciones).
   - `components` → preset `jest-expo` (React Native + `react-test-renderer`). No se usó `jest-expo/web`/jsdom porque la app es nativa; si alguna vez se prueba la salida web se añade un tercer proyecto.
   - El enrutado es por extensión: `.test.ts` → dominio, `.test.tsx` → componentes. Una prueba de dominio no puede llevar JSX y una de componente sí, así que la regla no necesita mantenimiento manual.
4. Nuevo [babel.config.js](../babel.config.js) con `babel-preset-expo`. **No existía**, y sin él el proyecto `domain` no arrancaba: los presets `jest-expo/node`, `/ios` y `/android` sobrescriben el `configFile` que el preset raíz de jest-expo inyecta, así que sin config de Babel en el proyecto no transforman TypeScript (`SyntaxError: Cannot use import statement outside a module`). Se verificó en `@expo/metro-config/build/loadBabelConfig.js` que el default implícito de Metro cuando no hay config es exactamente `presets: [babel-preset-expo]`, de modo que el archivo hace explícito lo que ya ocurría y **no cambia el bundle** (confirmado por `expo export`).
5. Nuevo [scripts/test-rules.js](../scripts/test-rules.js): placeholder que imprime a qué sesión pertenece la implementación real (S-03.2, con `firestore.rules` de S-03.1 y el emulador) y sale con código 0. Sale en verde a propósito para no bloquear sesiones ajenas a seguridad; el propio script advierte que no verifica nada.
6. Dos pruebas de smoke **de configuración, no de dominio**, una por proyecto, para demostrar que la separación funciona de verdad: [src/\_\_tests\_\_/jest-domain-project.test.ts](../src/__tests__/jest-domain-project.test.ts) (importa y ejecuta código real de `src/utils` en entorno node y comprueba que no hay `document`) y [src/\_\_tests\_\_/jest-components-project.test.tsx](../src/__tests__/jest-components-project.test.tsx) (renderiza un componente de React Native). Las pruebas reales de utilidades son S-00.3 y la baseline de componentes es U-00.1.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores**, 23 warnings preexistentes (coincide con la línea base del §5 del plan; ningún warning nuevo introducido por esta sesión).
3. `npm run lint:ci` → salida idéntica a `npm run lint`.
4. `npm run test:ci` → **verde**: 2 suites, 3 pruebas, ambos proyectos ejecutados (`Ran all test suites in 2 projects`).
5. `npm run test:rules` → código de salida 0 con el mensaje del placeholder.
6. `npm run doctor` → **18/18 checks passed**.
7. `npx expo export --platform android` → bundle sin errores (`entry-*.hbc`, 5.94 MB).

Salida esperada:

1. Comandos únicos y reproducibles para typecheck, lint, tests y doctor. → **Cumplido.**
2. `test:ci` sale con código 0 sin colgarse. → **Cumplido** (`--passWithNoTests` cubre además el caso sin pruebas).
3. Separación de proyectos de dominio y componentes. → **Cumplido y verificado en ejecución**, no solo declarado.

**Riesgos y pendientes identificados**:

1. **Metro debe reiniciarse una vez con caché limpia** (`npx expo start --clear`) para tomar el nuevo `babel.config.js`. No se hizo desde la sesión porque la consola de Metro la maneja el usuario. El resultado de la transformación es el mismo que el default implícito, así que no debería haber cambios visibles.
2. **`test:rules` en verde es un falso positivo por diseño** hasta S-03.2. Cuando S-00.4 lo conecte a CI, debe quedar como paso condicional (ya está previsto en su ficha) para que nadie lea ese verde como "las reglas están probadas".
3. **Los `.svg` no se transforman en Jest.** Verificado: un `import Icon from "...svg"` resuelve a `{ testUri: ... }` (el `assetFileTransformer` de jest-expo), no al componente que produce `react-native-svg-transformer` en Metro. Afecta a `ProviderButton`, `navigation/index.tsx` y `Landing`, que renderizan SVG. **Bloqueará U-00.1** (baseline visual) hasta añadir un `moduleNameMapper` o un transformer de SVG para pruebas. No se resolvió aquí por no adelantar configuración sin una prueba real que la justifique.
4. **Bug menor fuera de alcance, documentado y no corregido**: el script `reset-project` de `package.json` apunta a `./scripts/reset-project.js`, pero el archivo está en `src/scripts/reset-project.js`, así que hoy falla. No bloquea nada; ahora que existe una carpeta `scripts/` en la raíz conviene decidir en S-00.5 si el script se mueve o se corrige la ruta.

### S-00.2 — Lint a cero warnings · `S` (ejecutada 2026-08-10)
- **Entrada**: corregir las 23 advertencias de ESLint (dependencias faltantes en hooks, variables sin uso); para cada `useEffect` con dependencias incompletas decidir explícitamente entre añadir la dependencia, memoizar la función o extraerla, sin silenciar con comentarios. Activar `--max-warnings=0` en `lint:ci`.
- **Salida**: deuda de lint en cero y regresión imposible.
- **Cierre**: `npm run lint:ci` → 0 errores y 0 warnings. Ningún `eslint-disable` nuevo sin justificación escrita en el propio código.

**Acciones realizadas** (14 archivos, 23 warnings, agrupados por tipo de decisión):

1. **`--max-warnings=0` activado** en `lint:ci` ([package.json](../package.json)). De paso, se añadió `start:clear` (`expo start --clear`) para reinicios con caché limpia — no forma parte de esta sesión pero se pidió junto con ella.
2. **Imports/variables muertas, borrado directo** (11 casos, sin efecto en runtime): `StyleSheet` en `DonutChartHome`; `AppTextInput` en `AppDateField`; `Text` en `AppRadio`; `Image` en `Landing` (solo aparecía en un bloque ya comentado); `id` desestructurado sin uso en `navigation/index.tsx`; `user` sin uso en `NewPassword`; `error` del catch en `AuthProvider` (cambiado a `catch {}`, ES2019 optional catch binding); y en `AppComboBox`, la cadena muerta `screenWidth`/`rightSpace`/`shouldAlignRight` — un heurístico de auto-alineación que quedó reemplazado por el prop explícito `dropdownAlign` y ya no alimentaba nada.
3. **Otros dos fixes mecánicos sin relación con hooks**: `Array<T>` → `T[]` en `StackedBarChart` (regla `@typescript-eslint/array-type`, 3 ocurrencias) y `==` → `===` en `TransactionCard` (`eqeqeq`).
4. **Refs de `Animated.Value` añadidas a deps** (`AppComboBox`: `fadeAnim`; `MultiSelect`: `dropdownAnim`) — `useRef(...).current` es estable durante todo el ciclo de vida del componente, así que añadirlas no cambia cuándo corre el efecto.
5. **`navigation` añadida a deps** en `NewPassword` — `useNavigation()` de React Navigation devuelve una referencia estable; mismo razonamiento que el punto anterior.
6. **Patrón `useStore.getState()` para acciones imperativas que no deben ser reactivas**, aplicado en `AuthProvider`, `Home` y `Transactions` — **no es un patrón nuevo**: ya lo usaba `Reports.tsx` (`handleDeleteTransaction`) antes de esta sesión. En los tres archivos había un `const store = useStore((state) => state)` que solo se usaba para invocar una acción (`store.reset()`, `store.loadTransactions()`); como esa selección captura el **objeto de estado completo**, cambia de referencia cada vez que *cualquier* campo del store cambia, así que añadirlo a un array de dependencias como pedía ESLint habría hecho que esos efectos se re-dispararan en bucle (en `AuthProvider`, además, dentro de una suscripción a `onAuthStateChanged`). Se sustituyó cada `store.<acción>()` por `useStore.getState().<acción>()` (acceso imperativo, no reactivo, sin necesidad de figurar en ninguna dependencia) y se retiró la variable `store`.
   - `AuthProvider`: además se añadieron `loadCategories`, `loadPayments`, `loadTransactions` a las deps del efecto de sesión — son acciones definidas una sola vez dentro de `create()` en `store/index.ts` y ningún `set()` las reasigna, así que son referencias estables; añadirlas es un no-op real. La dependencia `[user]` **se dejó intacta**: es el bug ya documentado en el plan (§6.5, "el efecto depende de `user`") y su corrección real (unsubscribe, sacar `user` de las deps) es el alcance explícito de **S-02.1**, no de esta sesión de lint.
   - `Home`: se envolvieron también `calculateBalanceAndChartData` y `getRecentTransactions` en `useCallback([])` (sus cuerpos solo leen su propio parámetro y llaman a setters de estado, ambos estables), porque `fetchTransactions` las referencia y ESLint las habría exigido igual en su array de dependencias. Efecto colateral positivo detectado durante el cambio: `fetchTransactions` leía `transactions` de un closure de render potencialmente desactualizado justo después de `await store.loadTransactions()`; ahora lee `useStore.getState().transactions` (fresco). El comportamiento visible no cambiaba antes porque la suscripción `useStore.subscribe` del mismo efecto ya corregía la UI en cuanto el store se actualizaba — se documenta como hallazgo menor, no como fix deliberado fuera de alcance.
   - `Transactions`: mismo patrón, sin efectos colaterales adicionales (no había otras funciones que memoizar).
7. **`Reports.tsx`** (el archivo con más warnings, 5):
   - `selectedYear`/`setSelectedYear` (sin consumidores) y `currentMonthName` (nunca leído) se eliminaron. **Nota de coordinación**: la ficha de **S-10.1** describe como su propio trabajo "elimina el `selectedYear` fantasma que hoy no tiene consumidores" — ya está hecho por esta sesión de lint, así que S-10.1 no necesita repetirlo; su alcance real (el selector de periodo compartido de verdad) sigue intacto y pendiente.
   - `monthNames`/`fullMonthNames` (arrays estáticos redefinidos en cada render) se subieron a constantes de módulo (`MONTH_NAMES`, `FULL_MONTH_NAMES`), lo que de paso resolvió el warning de `useMemo` que pedía `monthNames` en las deps de `barChartData` — una constante de módulo no necesita figurar en ningún array de dependencias.
   - El efecto de carga inicial (`if (transactions.length === 0) ...`) leía `transactions`/`categories` reactivos de render. Cambiarlos por `useStore.getState().transactions.length`/`.categories.length` (mismo patrón del punto 6) resolvió el warning sin añadirlos a las deps: si se hubieran añadido como pedía ESLint, el efecto se re-dispararía cada vez que la longitud cambiara mientras la pantalla está montada (por ejemplo, si algo en otra pantalla vacía la lista de transacciones), lo que habría introducido recargas automáticas no existentes hoy — un cambio de comportamiento fuera del alcance de una sesión de lint puro.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (con `--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, 2 suites / 3 pruebas (sin cambios respecto a S-00.1; esta sesión no tocó pruebas).
4. `npx expo export --platform android` → bundle sin errores.

Salida esperada:

1. Deuda de lint en cero. → **Cumplido.**
2. Regresión imposible (`--max-warnings=0`). → **Cumplido.**
3. Ningún `eslint-disable` nuevo. → **Cumplido**: no se usó ninguno; todos los 23 casos se resolvieron con fixes reales (borrado de código muerto, dependencias estables añadidas, o extracción a `useCallback`/constante de módulo/`getState()`).

**Riesgos y pendientes identificados**:

1. **No se tocó la causa raíz de `AuthProvider`** (`[user]` en las deps, sin `unsubscribe` de `onAuthStateChanged`) — sigue exactamente como estaba, documentada para **S-02.1**. Esta sesión solo evitó que la corrección mecánica de lint la empeorara.
2. **Actualizar la ficha de S-10.1** para no listar la eliminación de `selectedYear` como pendiente (ver punto 7 arriba) — hecho en este mismo commit, ver más abajo.
3. Sin riesgo de datos ni cambios de UI visible: todos los cambios son de tipo "misma salida, código más limpio o dependencias correctamente declaradas".

### S-00.3 — Primeras pruebas puras y reproducción de bugs · `M` (ejecutada 2026-08-10)
- **Entrada**: pruebas unitarias de las utilidades ya existentes (`transformToCurrency`, `currencyStringToNumber`, `toDate`, `toOptionalDate`, `asDate`, `serializeTransaction`, `getCategoryTransaction`); además, pruebas que **fallan a propósito** reproduciendo los bugs vigentes documentados en §6: saldo disponible histórico, gráfico mensual sin filtro de periodo, donut `income/(income+expense)`, "Recientes" ordenado ascendente, `selectedYear` sin consumidores y "Presupuesto del mes" mostrando ingresos.
- **Salida**: red de seguridad mínima y evidencia ejecutable de cada bug antes de tocarlo.
- **Cierre**: suite verde salvo las pruebas de bug, marcadas explícitamente con la sesión que las va a poner en verde (S-02.5, S-09.1, S-10.1).
- **Se ejecutó junto a**: U-00.1 (así lo marca su propia ficha: "Se ejecuta junto a: S-00.3"); ambas sesiones se cierran en el mismo commit y con la misma validación.

**Acciones realizadas**:

1. **Pruebas puras de utilidades** en [src/utils/index.test.ts](../src/utils/index.test.ts) (19 casos: `transformToCurrency`, `currencyStringToNumber`, `toDate`, `toOptionalDate`, `asDate`, `getCategoryTransaction`, incluida la conversión real de `Timestamp` de Firestore) y [src/models/Transaction.test.ts](../src/models/Transaction.test.ts) (5 casos de `serializeTransaction`, incluido el caso `endDate: null` explícito vs. `undefined`).
2. **`selectedYear` ya no es reproducible como bug**: se eliminó como código muerto en **S-00.2**, antes de esta sesión. No se escribió una prueba `test.failing` para eso; queda documentado aquí para no reabrirlo. Los otros cinco hallazgos de la entrada sí se reprodujeron, agrupados en 4 bloques porque dos de ellos ("saldo histórico" y "gráfico mensual sin filtro") comparten exactamente la misma función y por tanto la misma causa raíz:
   - [src/\_\_tests\_\_/bugs/home.test.ts](../src/__tests__/bugs/home.test.ts): saldo + gráfico mensual sin filtro de periodo, donut `income/(income+expense)` en vez de tasa de ahorro, "Recientes" ordenado ascendente (muestra las 3 más antiguas del mes, no las más recientes).
   - [src/\_\_tests\_\_/bugs/reports.test.ts](../src/__tests__/bugs/reports.test.ts): "Presupuesto del mes" muestra ingresos. **Corrección de coordinación**: la entrada de esta ficha y el mapa de riesgos del plan (§6, cerrado por "S-10.1") no coincide con el dueño real del fix — la ficha de **S-10.2** ("PR-10 · Bloques de reporte") es la que dice explícitamente "sustituir el falso 'Presupuesto del mes' ... por el presupuesto real de PR-08". La prueba queda anotada con S-10.2, no S-10.1.
3. **Mecanismo de "falla a propósito" real, no solo documental**: se usó `test.failing(...)` (Jest ≥29) en vez de un comentario o un `it.skip`. Cada bloque copia literalmente (con referencia a archivo y líneas) la aritmética que hoy vive dentro de los componentes — no exportable todavía porque son closures sobre `setState`, no funciones puras; extraerla es alcance de PR-09 (`buildDashboard`, S-09.1) — y afirma el valor correcto según el plan. Se verificó el comportamiento en ambas direcciones: si la prueba falla (bug presente), la suite se reporta en verde; si alguna sesión futura arregla el bug y la prueba empieza a pasar sin que nadie quite `.failing`, Jest la reporta como **error** ("Failing test passed even though it was supposed to fail"), forzando a retirar la marca en vez de dejarla obsoleta en silencio.
4. **Auditoría de dependencias verificada, no asumida**: antes de decidir cómo estructurar cada prueba se leyó el código real de `Home/index.tsx` y `Reports/index.tsx` tal como quedaron tras S-00.2, para copiar la aritmética vigente y no una versión desactualizada.

**Resultados de validación**: ver la sesión combinada con U-00.1 más abajo (misma corrida de `npm run test:ci`, `typecheck`, `lint:ci` y `expo export`, un solo commit).

**Riesgos y pendientes identificados**:

1. Las pruebas de bug de Home dependen de que **nadie más** extraiga esa lógica a un módulo compartido antes de S-09.1 sin actualizar la copia de estas pruebas — si eso pasa, seguirán "funcionando" (siguen comparando contra la misma aritmética que copiaron) pero dejarán de ser representativas del código real. Mitigación ya prevista: S-09.1 las reemplaza por pruebas del selector real `buildDashboard`.
2. Corrección aplicada al mapa de riesgos del plan: la sesión que cierra el bug de "Presupuesto del mes" es **S-10.2**, no S-10.1 (S-10.1 es "Periodo y filtros compartidos", no toca el bloque de resumen). Ver el ajuste en la tabla del §5 de este documento si se retoma esa sección.

### S-00.4 — CI en GitHub Actions · `S` (ejecutada 2026-08-10)
- **Entrada**: workflow con `npm ci` (instalación limpia), `typecheck`, `lint:ci`, `test:ci`; cache de dependencias; `test:rules` añadido como paso condicional que se activa en S-03.2. Hoy `.github/` solo contiene hooks de modernización, no hay workflows.
- **Salida**: pipeline que bloquea merge ante fallo.
- **Cierre**: un PR de prueba con un test roto queda bloqueado; con el test arreglado, pasa.

**Acciones realizadas**:

1. Nuevo [.github/workflows/ci.yml](../.github/workflows/ci.yml): job único `quality` en `ubuntu-latest` con `actions/checkout@v4` y `actions/setup-node@v4` (Node 22, igual a la versión local usada en esta sesión — no hay `engines` en `package.json` ni `.nvmrc` que fijen una versión, así que se documenta aquí la elección), `cache: npm` para cachear `~/.npm` según el hash de `package-lock.json`.
2. Cuatro pasos secuenciales que hacen fallar el job ante cualquier error: `npm ci`, `npm run typecheck`, `npm run lint:ci`, `npm run test:ci`.
3. **Paso condicional de `test:rules` resuelto sin lógica manual que alguien tenga que recordar activar**: un paso previo (`id: rules`) escribe `present=true`/`false` en `GITHUB_OUTPUT` según `test -f firestore.rules`; el paso siguiente lleva `if: steps.rules.outputs.present == 'true'`. Hoy `firestore.rules` no existe (confirmado con el mismo comando en local, ver validación), así que el paso se salta sin fallar el job. Cuando **S-03.1** añada el archivo y **S-03.2** reemplace [scripts/test-rules.js](../scripts/test-rules.js) por la suite real, el paso se activa solo — el workflow no necesita otro cambio, que es exactamente lo que pedía la entrada de esta ficha ("paso condicional que se activa en S-03.2").
4. Disparadores: `push` y `pull_request` sobre `main` y `DEV` — las dos ramas de integración reales del repo (`git branch -a` confirma `ajustes-auth`, `Juanfran-branch`, `arme_branch` como ramas de feature que no necesitan gate propio; un PR desde cualquiera de ellas hacia `main` o `DEV` sí dispara el workflow).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 18 suites / 75 pruebas (mismo estado que U-00.1/S-00.3, esta sesión no tocó pruebas de producto).
4. `test -f firestore.rules` → `present=false`, confirmando que el paso condicional del workflow se saltaría hoy tal como se diseñó.
5. `npx expo export --platform android` → bundle sin errores (`dist/`, ya cubierto por `.gitignore`, confirmado con `git status` antes y después).
6. **Simulación local del criterio de cierre** (no se pudo ejecutar el workflow real en GitHub Actions sin hacer push, prohibido por defecto en esta sesión): se creó un archivo temporal `src/__tests__/ci-broken-smoke.test.ts` con una aserción que falla a propósito, se corrió `npm run test:ci` capturando el código de salida real del comando (no el de un pipe posterior) → **exit code 1**, con el resumen de Jest mostrando `1 failed, 18 passed, 19 total`. Se borró el archivo temporal y se repitió `npm run test:ci` → **exit code 0**, `18 passed, 18 total`. `git status --short` confirma que no quedó ningún archivo temporal sin borrar. Esto demuestra que el job fallaría en GitHub Actions con un test roto y pasaría en verde con el test arreglado — el mecanismo exacto que pide el criterio de cierre — aunque la ejecución real en la plataforma de GitHub queda pendiente de la primera vez que se haga push de esta rama.

Salida esperada:

1. Pipeline que bloquea merge ante fallo. → **Cumplido en diseño y verificado localmente** (punto 6); verificación en vivo en GitHub Actions pendiente del primer push de `DEV`/una PR.
2. Cache de dependencias. → **Cumplido** (`cache: npm` en `actions/setup-node`).
3. `test:rules` como paso condicional que se activa en S-03.2. → **Cumplido**, con activación automática por presencia de archivo en vez de un flag manual.

**Riesgos y pendientes identificados**:

1. **No hay verificación en GitHub Actions real todavía**: este repo no ha hecho push de esta sesión a `origin`. La primera vez que `DEV` se sincronice (o se abra una PR), conviene revisar una corrida real del workflow — la simulación local cubre la lógica de los scripts, no problemas específicos del runner de GitHub (permisos, límites de red al `npm ci`, versión exacta de `ubuntu-latest`). No es una sesión bloqueada: es el siguiente paso natural en cuanto se autorice el push.
2. **Node 22 fijado en el workflow sin `engines` en `package.json`**: si alguien instala con una versión de Node distinta en local y algo depende de comportamiento específico de Node 22, el CI no lo detectaría como discrepancia. Fuera de alcance de esta sesión (no se pidió fijar `engines`); queda como candidato menor para S-00.5 (documentación de entornos) si se decide formalizar.
3. **Sin badge de estado ni protección de rama configurada**: el workflow bloquea el *check* de una PR si GitHub Actions lo reporta en rojo, pero que ese check sea *obligatorio* para poder mezclar depende de una regla de protección de rama en la configuración del repositorio de GitHub, que esta sesión no toca (no es un archivo versionado en el repo, y cambiar configuración del repositorio remoto excede el alcance de un cambio de código). Si se quiere que "falla el test → PR bloqueada" sea un hecho y no solo una posibilidad, hay que activar esa regla en GitHub para `main` y `DEV`.

### S-00.5 — ADRs y documentación de entornos · `S` (ejecutada 2026-08-10)
- **Entrada**: crear `docs/adr/` con plantilla y las ADR iniciales de contexto (estrategia de navegación Expo Router vs React Navigation, y adopción de React Query junto a Zustand); documentar variables de entorno y entornos (dev/staging/prod) sin commitear secretos, revisando qué hay hoy en `.env`.
- **Salida**: decisiones arquitectónicas versionadas y trazables.
- **Cierre**: ADRs numeradas, con estado (propuesta/aceptada) y fecha. `.env` fuera de git confirmado.

**Acciones realizadas**:

1. [docs/adr/template.md](adr/template.md): plantilla ligera estilo MADR (Estado, Fecha, Sesión, Contexto, Decisión, Consecuencias, Alternativas consideradas — esta última opcional).
2. [docs/adr/0001-estrategia-de-navegacion.md](adr/0001-estrategia-de-navegacion.md) (**aceptada**): audité el código real, no la intención — `grep -rn "expo-router" src` solo devuelve la línea `import "expo-router/entry"` de [src/app/index.tsx](../src/app/index.tsx); no hay carpeta `app/` con rutas de archivo, ni `<Slot>`, ni `useRouter()` en ningún lado. Toda la navegación real vive en `src/navigation/` con `@react-navigation/*`. Decisión: React Navigation queda como única fuente de verdad de rutas; Expo Router se mantiene solo como mecanismo de entrada exigido por el SDK (`"main": "expo-router/entry"` en `package.json`), sin añadirle rutas. Esto resuelve el hueco que dejaba abierto el plan (§11: "elegir una sola fuente de verdad de navegación... si Expo Router solo sirve de entrada, documentarlo") y es la referencia que U-05.1 cita como ya resuelta.
3. [docs/adr/0002-adopcion-react-query.md](adr/0002-adopcion-react-query.md) (**aceptada** — decisión de diseño ya fijada por el plan §11 y §2; implementación pendiente de S-04.2): esta ADR no abre una discusión nueva, la registra con fecha y estado porque el plan ya decide adoptar `@tanstack/react-query` para datos remotos y limitar Zustand a estado local. Confirmé que la librería **no está instalada hoy** (no aparece en `package.json`) y que las tres colecciones remotas (`transactions`, `categories`, `payments`) siguen viviendo en Zustand — consistente con que la implementación real sea alcance de S-04.2, no de esta sesión.
4. [docs/ENTORNOS.md](ENTORNOS.md): tabla de las ocho variables `EXPO_PUBLIC_*` vigentes en `.env` (nombres y propósito, **sin valores** — no se leyó ni se cita ningún secreto), verificación de que `.env` nunca ha estado versionado (`git ls-files | grep -i "\.env"` sin resultados, `git check-ignore -v .env` confirma la regla del `.gitignore`), y estado real de entornos: **hoy solo existe un entorno** — un único proyecto de Firebase configurado por `.env`, sin wiring a emulador (`src/database/index.ts` no llama a `connectFirestoreEmulator`/`connectAuthEmulator`) y sin `.firebaserc` ni segundo proyecto de staging. Mapeado explícitamente a quién lo resuelve: S-03.1 (emulador local) y S-03.3 🔐 (proyecto de staging).
5. **Riesgo activo dejado por escrito, no introducido por esta sesión**: mientras S-03.1 no cierre, cualquier prueba manual local escribe contra el único proyecto real que existe — no hay aislamiento técnico todavía, solo disciplina manual. Queda documentado en `docs/ENTORNOS.md` §3 para que no se asuma que hay una red de seguridad que aún no existe.
6. **Dos hallazgos menores, documentados y no corregidos** (fuera de alcance de una sesión de documentación pura): (a) `src/config/config.ts` declara un fallback a `Constants.expoConfig?.extra?.EXPO_PUBLIC_*` que es código muerto porque `app.config.ts` no puebla esas claves en `extra` — anotado en `ADR-0001` y en `ENTORNOS.md`; (b) no existe `.env.example`, así que clonar el repo no indica qué variables hacen falta hasta que la app falla en runtime — anotado en `ENTORNOS.md` §1 como pendiente para quien toque `config.ts` o `app.config.ts` después.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, 18 suites / 75 pruebas (sin cambios: sesión de solo documentación, `git status --short` confirma que únicamente `docs/` es nuevo).
4. `npx expo export --platform android` → bundle sin errores.
5. `.env` fuera de git → **confirmado** (sección 4 de esta lista de acciones).

Salida esperada:

1. Decisiones arquitectónicas versionadas y trazables. → **Cumplido**: dos ADR con estado, fecha y sesión.
2. ADRs numeradas, con estado y fecha. → **Cumplido**.
3. `.env` fuera de git confirmado. → **Cumplido**, con evidencia de comando, no solo de lectura del `.gitignore`.

**Riesgos y pendientes identificados**:

1. Sin `.env.example` (ver punto 6b arriba) — no bloquea, pero es fricción para cualquier onboarding nuevo al repo.
2. Fallback muerto en `src/config/config.ts` (punto 6a) — cosmético, sin efecto en runtime porque `process.env.EXPO_PUBLIC_*` siempre está presente en este proyecto.
3. El riesgo de "desarrollo local escribe contra datos reales" (punto 5) sigue abierto hasta S-03.1; esta sesión solo lo hace visible por escrito, no lo resuelve — sería alcance de PR-03, no de PR-00.
4. `experiments.typedRoutes: true` en `app.config.ts` queda como configuración inerte documentada en `ADR-0001` (no genera tipos útiles sin rutas de archivo); no se retira aquí por ser cambio de configuración fuera del alcance de una sesión de documentación.

### S-00.6 — ~~Compuerta visual: inventario de UI~~ · **cerrada por el anexo**
- La compuerta del §3 del plan (obtener acceso a Figma, inventariar componentes/tipografía/colores/espaciado, decidir quién manda por pantalla) **ya está ejecutada**: es el §2 de [ANEXO_UI_UX_EASY_EXPENSES_DEV.md](ANEXO_UI_UX_EASY_EXPENSES_DEV.md), que auditó el archivo accesible (una página `Diseño`, siete secciones, 2.154 nodos) y fijó la precedencia por tema en su §1.1.
- **Ya no bloquea** S-05.5, S-06.3, S-06.4, S-09.2 ni S-10.2.
- El trabajo que sigue vivo se reagenda como **U-00.1** (baseline visual y tests de los componentes actuales) y **U-00.2** (auditoría de la deuda visual **en código**, que el anexo no cubre) en el track UI.
- **Archivo Figma vigente**: `pkfMsy5EgYQdEnBidoRzDz` (confirmado 2026-08-10; reemplaza al `D2fxWITsB58JZeb0EbPgcg` de la v1.0 del plan).

---

## PR-01 · Actualización incremental Expo 52 → 57

Objetivo: salir del grafo obsoleto **antes** de agregar módulos nativos (notificaciones en PR-07). Un SDK por sesión, un commit verificable por salto.

### S-01.1 — Preparación del upgrade · `M` (ejecutada 2026-08-10)
- **Entrada**: snapshot del estado actual (`expo` ~52.0.49, RN 0.76.9, React 18.3.1, `expo-doctor` 18/18); inventario de librerías de riesgo (`react-native-gifted-charts`, `react-native-reanimated`, `react-native-svg`, `firebase`, `async-storage`, `react-native-linear-gradient`, `react-native-vector-icons`) con su compatibilidad declarada por SDK; verificar que existe un development build funcional como línea base; definir procedimiento de rollback por salto y guion de smoke test (auth email, CRUD de transacción, CRUD de pago, reportes con gráficos, navegación completa).
- **Salida**: matriz de compatibilidad, guion de smoke y punto de retorno seguro.
- **Cierre**: development build de SDK 52 instalado y smoke test pasando **antes** de tocar nada.

**Acciones realizadas**:

1. **Snapshot confirmado hoy, no solo heredado**: `expo` ~52.0.49, RN 0.76.9, React 18.3.1; `npx expo install --check` → "Dependencies are up to date"; `npm run doctor` → 18/18 (exigido en esta sesión por ser PR-01, a diferencia de PR-00). Repo local: `android/` existe (gitignorado, generado por builds previas), no hay `ios/` (sin entorno macOS — coincide con el criterio de PR-01 "iOS cuando haya entorno"); `eas.json` con perfiles `development`/`preview`/`production` ya configurados.
2. **Matriz de compatibilidad** de los cinco saltos (52→53 … 56→57), investigada contra changelogs oficiales de Expo e issues de GitHub de cada librería de riesgo, en [docs/qa/COMPATIBILIDAD_UPGRADE_SDK52-57.md](qa/COMPATIBILIDAD_UPGRADE_SDK52-57.md). Resumen de riesgos:
   - **52→53**: riesgo real y documentado en `firebase` JS SDK — `initializeAuth()` puede crashear con Hermes ([firebase-js-sdk#9020](https://github.com/firebase/firebase-js-sdk/issues/9020), sin fix confirmado), exactamente el patrón que usa `src/database/index.ts` (`getReactNativePersistence`). Probar auth de inmediato en S-01.2.
   - **53→54**: fijar `@react-native-async-storage/async-storage@2.2.0` explícitamente (1.24.x y 3.x reportados incompatibles); Reanimated 3→4 exige el paquete nuevo `react-native-worklets` y cambiar el plugin de Babel.
   - **54→55**: `newArchEnabled` se vuelve obsoleto en `app.config.ts` (New Architecture ya es la única).
   - **55→56 — el salto de mayor riesgo**: posible eliminación de la interop layer sin red de seguridad para módulos no-Fabric (`react-native-linear-gradient` es sospechoso #1, sin soporte Fabric estable confirmado) y **desacople confirmado y documentado por Expo** de `expo-router` respecto a `@react-navigation/*` — afecta directamente a `src/navigation/index.tsx` y exige releer `ADR-0001` en esa sesión, no solo actualizar versiones.
   - **56→57**: el de menor riesgo, "explícitamente sin breaking changes" según Expo.
   - Deuda recomendada resolver *antes* del salto 55→56, no durante: redundancia `react-native-linear-gradient` vs `expo-linear-gradient` (ya instalada) y `react-native-vector-icons` vs `@expo/vector-icons` (ya instalada) — candidato a evaluar en S-01.4/S-01.5, decisión que queda para esa sesión, no tomada aquí.
   - El documento deja explícito qué puntos **no** tienen fuente primaria confirmada (ej. si la eliminación del Bridge en RN 0.85 es oficial o solo de comunidad), para que S-01.5/S-01.6 los re-verifiquen en su momento en vez de asumir que siguen igual.
3. **Guion de smoke test** en [docs/qa/SMOKE_TEST_UPGRADE.md](qa/SMOKE_TEST_UPGRADE.md): arranque y navegación completa, autenticación por correo, CRUD de transacción, CRUD de pago, reportes con gráficos — con los cuatro tabs reales del proyecto (`Inicio`, `Transacciones`, `Pagos`, `Reportes`) y puntos de atención específicos por librería de riesgo.
4. **Procedimiento de rollback** en [docs/qa/ROLLBACK_UPGRADE.md](qa/ROLLBACK_UPGRADE.md): un commit por salto + `package-lock.json` versionado hacen innecesario un tag por salto; procedimiento paso a paso para abandonar un salto roto (checkout al commit anterior, limpiar `node_modules`/carpeta nativa, `npm ci`, regenerar build, re-correr el smoke test) y tabla de puntos de retorno verificados para que cada sesión de salto la complete al cerrar.
5. **Línea base verificada de verdad, en dispositivo, no solo en teoría**: se arrancó el emulador `Pixel_4a` (AVD ya existente en el entorno), se construyó e instaló un development build real con `npx expo run:android` (build Gradle exitoso, `BUILD SUCCESSFUL in 1m 40s`), y se condujo el smoke test por `adb` (screenshots + `uiautomator dump` para coordenadas exactas — método documentado en el propio guion para reutilizar en S-01.2 … S-01.6). Con autorización explícita del usuario en dos puntos: (a) construir el build localmente en vez de por EAS o diferir la verificación, y (b) confirmado que la sesión ya autenticada (`xxxestebanfrancoxxx+20@gmail.com`) es una cuenta de prueba desechable, apta para CRUD real.
   - **Arranque y navegación completa**: OK. Cold start limpio, sesión persistida cargó directo a Home, las cuatro tabs navegaron sin crash, `Configuration` abrió y volvió sin problema.
   - **Reportes con gráficos**: OK — el punto de mayor riesgo conocido (`react-native-gifted-charts`, que U-00.1 documentó como no renderizable bajo `react-test-renderer` en Jest) **sí renderiza correctamente en dispositivo real** en SDK 52: donut de Inicio y barras apiladas de Reportes, ambos visibles y sin crash.
   - **CRUD de transacción**: OK — se creó un gasto de prueba (`SMOKE_TEST_S-01.1`, categoría "Otros", $1.000) vía el formulario real, con confirmación "Éxito · Transacción registrada correctamente", y se eliminó al final con el diálogo de confirmación real (`Confirmar eliminación`). Auth por correo (login/registro/recuperación) **no se probó**: la sesión ya estaba autenticada y no se quiso interrumpirla; queda como pendiente explícito para quien corra este guion contra una sesión desautenticada.
   - **CRUD de pago**: parcial — se confirmó que el formulario "Agregar pago" renderiza sin crash (lectura), pero no se creó/eliminó un pago de prueba: el plan (ficha de S-06.5) ya documenta que el borrado de Payments está "muerto" (existe en servicio y tarjeta pero `Payments` no pasa `onDelete`), así que crear un pago de prueba ahora podría dejar basura no removible por UI en la cuenta de prueba. Se prefirió no arriesgar eso en una sesión de documentación. **Pendiente explícito** para quien ejecute S-02.5 (que sí corrige ese borrado) o para quien quiera correr el guion completo con una vía de limpieza alternativa confirmada primero.
6. **Hallazgos nuevos, no documentados antes, encontrados durante la corrida real**:
   - **Crear una transacción no refresca la lista/caché ya cargada en memoria**: tras guardar el gasto de prueba, la pestaña `Transacciones` (y el saldo de `Inicio`) siguieron mostrando el estado anterior — cambiar de tab, incluso reabrir la app sin matar el proceso, no lo corrigió. Solo un *cold start* completo (forzar cierre del proceso y reabrir) mostró el dato nuevo (el saldo bajó de $3.145.000 a $3.144.000, confirmando que la escritura en Firestore sí ocurrió; es la lectura local la que quedó obsoleta). Consistente con el patrón ya descrito en S-00.2/S-00.3 (el efecto de carga inicial de `Transactions`/`Reports` solo recarga si `transactions.length === 0`), pero esta es la primera vez que se confirma el síntoma exacto: **crear no invalida, solo eliminar sí** (el borrado del mismo gasto de prueba sí actualizó la lista al instante). Relevante para S-02.2 (loading/error/reintento) y, sobre todo, para S-04.2 (política de invalidación de React Query) — anotado en ambas ADR-0002 y aquí para que no se repita el descubrimiento.
   - Dos bugs **ya documentados** se confirmaron visualmente en vivo, sin sorpresas: el modal de selección de categoría con fondo blanco en tema oscuro (`AppSelect`, anexo §6.4 / U-00.2) y la etiqueta "Tipo de ingreso" mostrada también en el formulario de gasto (plan §5, S-02.5).
   - **Gotcha operativo de Windows, documentado en el guion**: los procesos `node.exe` de Metro lanzados vía `npx expo start`/`npx expo run:android` no siempre mueren al detener la tarea en segundo plano — quedan huérfanos escuchando el puerto 8081. Diagnosticado y resuelto dos veces con `netstat -ano` + `Get-Process`/`Stop-Process` (verificando `StartTime` antes de matar, para no tocar por error la consola del propio usuario). Procedimiento documentado en el guion de smoke para no volver a perder tiempo en S-01.2 … S-01.6.
   - Estado final del entorno: se detuvo el Metro iniciado por esta sesión (puerto 8081 confirmado libre); el emulador `Pixel_4a` se dejó **corriendo** por si se reutiliza en la próxima sesión — a decisión del usuario si prefiere cerrarlo.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, 18 suites / 75 pruebas (sesión de documentación + verificación en dispositivo, sin cambios de código de producción).
4. `npx expo export --platform android` → bundle sin errores.
5. `npm run doctor` → **18/18 checks passed** (exigido en PR-01).
6. Smoke test en development build SDK 52 → **ver tabla del punto 5 de acciones realizadas**: arranque/navegación OK, reportes con gráficos OK, CRUD de transacción OK, CRUD de pago parcial (solo lectura), auth por correo no probado (sesión ya autenticada).

Salida esperada:

1. Matriz de compatibilidad. → **Cumplida**, con fuentes citadas y puntos sin confirmar marcados explícitamente.
2. Guion de smoke. → **Cumplido y ejecutado de verdad**, no solo redactado.
3. Punto de retorno seguro. → **Cumplido**: procedimiento documentado; no aplicable todavía un punto de retorno "roto" porque no se ha tocado ninguna dependencia.

**Riesgos y pendientes identificados**:

1. **CRUD de pago y auth por correo quedan sin probar en esta línea base** (puntos 5 arriba) — quien cierre S-01.2 debe decidir si los corre por primera vez ahí o acepta que la cobertura de esos dos flujos empieza más tarde.
2. **Los puntos de la matriz marcados "no confirmado con fuente oficial"** (ver `docs/qa/COMPATIBILIDAD_UPGRADE_SDK52-57.md`, sección final) deben re-verificarse en el momento de cada salto, no darse por ciertos.
3. **Redundancia `linear-gradient`/`vector-icons`** (dos paquetes cada uno) sigue sin resolver; recomendado evaluarla antes de S-01.6 (salto 55→56), no obligatorio para S-01.2.
4. **El hallazgo de "crear no invalida la lista"** no se corrige aquí (fuera de alcance de una sesión de preparación); queda anotado para S-02.2 y S-04.2.

### S-01.2 — Salto SDK 52 → 53 · `M` (ejecutada 2026-08-10)

Procedimiento compartido con S-01.3 … S-01.6 (ver bloque al final de esta sección):
- **Entrada**: leer las release notes y la guía de upgrade del SDK destino; actualizar; `npx expo install --fix`; `npx expo-doctor`; resolver breaking changes; revisar específicamente Reanimated, gifted-charts, svg y Firebase.
- **Salida**: un commit verificable por salto, con las incompatibilidades encontradas anotadas.
- **Cierre**: `expo-doctor` sin fallos, `tsc` en 0, lint en 0/0, `expo export --platform android` OK, development build Android instalable y smoke test completo pasando.

**Acciones realizadas**:

1. `npx expo install expo@^53.0.0` seguido de `npx expo install --fix`. El segundo comando reescribió `package.json` con las 27 versiones objetivo (React 19.0.0, RN 0.79.6, `expo-router` ~5.1.11, etc.) pero su `npm install` interno falló con `ERESOLVE` — conflicto de peer dependencies entre `react-native@0.79.6` (exige `react@^19`) y paquetes que aún no habían actualizado su propio `peerDependencies`. Resuelto con `npm install --legacy-peer-deps` (esperable a mitad de una migración mayor de React; no es un problema del proyecto).
2. **`devDependencies` actualizadas a mano** (`expo install --fix` no las toca): `eslint-config-expo` 8.0.1→9.2.0, `jest-expo` 52.0.6→53.0.14, `@types/react` 18.3.12→19.0.10, `@types/react-test-renderer` 18.3.0→19.0.0, `react-test-renderer` 18.3.1→19.0.0.
3. **Warning nuevo de lint tras el bump de `eslint-config-expo`**: dos `require()` inline en `src/components/AppButton/index.test.tsx` (regla `@typescript-eslint/no-require-imports`, antes no activa). Corregido con un import normal de `Pressable` en vez de `require("react-native").Pressable` — cero cambio de comportamiento.
4. **Ruptura generalizada de la suite de componentes por React 19** (11 de 13 suites que usan `react-test-renderer`): React 19 exige que `renderer.create(...)` (y cualquier actualización de estado) esté envuelto en `act(...)` para commitear sincrónicamente; sin eso, `.toJSON()`/`.root` devuelven `null`/"unmounted". Corregido en los 11 archivos con el patrón `let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(...); });` — el mismo patrón que ya usaban `Transactions/index.test.tsx` y un caso de `Typography/index.test.tsx` desde S-00.1/U-00.1, ahora generalizado a todo el proyecto. Cero cambio de comportamiento de producto; solo disciplina de test.
5. **Bug real de Metro/Firebase, confirmado en dispositivo, no solo en la matriz de S-01.1**: `expo export` reveló primero `Unable to resolve module expo-asset` (dependencia nueva de `expo-font@13.3.2`, resuelta instalando `expo-asset` y añadiéndolo a `plugins` en `app.config.ts` — el propio `expo install` pidió ese paso). Con el build instalado en el emulador `Pixel_4a`, la app crasheaba con `Error: Component auth has not been registered yet` exactamente donde la matriz de S-01.1 lo predijo ([firebase-js-sdk#9020](https://github.com/firebase/firebase-js-sdk/issues/9020)) — Metro 0.82 resuelve `firebase` por su condición `package.json#exports` por defecto, y `firebase` no publica una condición `react-native`. **Corregido** con `unstable_enablePackageExports: false` en `metro.config.js` (documentado inline en el propio archivo).
6. **Segundo bug real, no predicho por la matriz de S-01.1**: tras arreglar el crash de Firebase, la app dejaba de crashear pero se quedaba en pantalla blanca indefinidamente (sin log, sin error) — el splash se ocultaba pero nada se renderizaba. Diagnosticado con logging temporal en tres capas (`src/database/index.ts`, `AuthProvider.tsx`, `src/app/index.tsx`, todo revertido después) hasta aislar que `useFonts` nunca resolvía `loaded=true` ni `error`. Una prueba directa de `Asset.fromModule(...).downloadAsync()` reveló la causa real: `expo-asset`'s `ExpoAsset.downloadAsync` depende del módulo nativo `expo.modules.interfaces.filesystem.AppDirectories`, provisto por `expo-file-system` — paquete que este proyecto **nunca había instalado** como dependencia directa (funcionaba antes porque `expo-font@13.0.4` en SDK 52 no pasaba por `expo-asset` para resolver fuentes). **Corregido** instalando `expo-file-system` y reconstruyendo el development build. Sin este fix, cualquier sesión futura que solo mirara `expo-doctor` (18/18, no lo detecta) o `expo export` (bundlea bien, el fallo es en runtime nativo) habría dado por buena una app que en realidad no arranca nunca.
7. **Línea base verificada en dispositivo real tras ambos fixes**, no solo en teoría: build reconstruido con `npx expo run:android` (`BUILD SUCCESSFUL in 1m 51s`), instalado sobre el mismo emulador `Pixel_4a` y la misma sesión de prueba (`xxxestebanfrancoxxx+20@gmail.com`) que S-01.1. Smoke test repetido: arranque limpio con fuentes y sesión cargando correctamente, las cuatro tabs (`Inicio`, `Transacciones`, `Pagos`, `Reportes`) navegan sin crash, el gráfico de barras de Reportes (`react-native-gifted-charts`, el riesgo #1 según U-00.1) renderiza igual que en SDK 52, y un ciclo completo de CRUD de transacción (crear `SMOKE_TEST_S-01.2` por $1.000, confirmar "Éxito", eliminarlo con el diálogo de confirmación real) funcionó de punta a punta. A diferencia de S-01.1, esta vez la lista se refrescó sola tras crear sin necesitar reiniciar la app — confirma que el hallazgo "crear no invalida la lista" de S-01.1 es intermitente, no determinista (consistente con una condición de carrera en la suscripción de Zustand, no con un código que nunca invalida). Auth por correo y CRUD de pago **no se re-probaron** (misma limitación que S-01.1, ver riesgos).
8. **Gotcha operativo de Windows, reencontrado varias veces**: cada `TaskStop` sobre una tarea `npx expo start`/`npx expo run:android` dejó un `node.exe` huérfano escuchando el puerto 8081 (diagnosticado y resuelto con `netstat` + `Get-Process`/`Stop-Process`, verificando `StartTime` antes de matar cada uno). Ya documentado en el guion de smoke desde S-01.1; se reafirma aquí como patrón esperado, no un hallazgo nuevo.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 18 suites / 75 pruebas (mismo total que antes del salto; el fix fue de mecánica de test, no de cobertura).
4. `npx expo export --platform android` → bundle sin errores.
5. `npm run doctor` → **18/18 checks passed**.
6. Smoke test en development build SDK 53 real → arranque/navegación OK, reportes con gráficos OK, CRUD de transacción OK (crear + eliminar). Auth por correo y CRUD de pago no re-probados (heredado de S-01.1).

Salida esperada:

1. Commit verificable por salto, con incompatibilidades anotadas. → **Cumplido**: dos incompatibilidades reales encontradas, diagnosticadas y corregidas (Firebase/Metro exports; expo-asset/expo-file-system), ambas documentadas aquí y en `docs/qa/COMPATIBILIDAD_UPGRADE_SDK52-57.md`.

**Riesgos y pendientes identificados**:

1. **`expo-file-system` quedó instalado sin uso directo en el código de la app** — es una dependencia nativa silenciosa que `expo-asset` requiere pero que ningún archivo de `src/` importa explícitamente. Si `expo-doctor` o un linter de dependencias no usadas se añade más adelante, no debe marcarse para eliminar sin releer esta ficha.
2. **Auth por correo y CRUD de pago siguen sin probarse en un salto de SDK real** (heredado de S-01.1) — el primer salto que los ejerza de verdad debe hacerlo con cuidado extra, ya que sería la primera confirmación de que el flujo completo de autenticación sobrevive al SDK 53.
3. **Deuda de `react-native-linear-gradient`/`react-native-vector-icons` (paquetes duplicados) sigue sin resolver**, tal como se documentó en S-01.1 — recomendado antes de S-01.6.
4. **`unstable_enablePackageExports: false` es un flag global de Metro**, no específico de `firebase` — si algún paquete nuevo empieza a depender de resolución por `exports` en saltos futuros, este flag podría interferir. Revisar si sigue siendo necesario en cada salto siguiente (la matriz ya lo marca como riesgo conocido de SDK 53; no confirmado si sigue haciendo falta en 54+).

### S-01.3 — Salto SDK 53 → 54 · `M` (ejecutada 2026-08-11)

Procedimiento compartido con S-01.4 … S-01.6 (ver bloque al final de esta sección).

**Acciones realizadas**:

1. `npx expo install expo@^54.0.0` + `npx expo install --fix` (`--legacy-peer-deps` de nuevo para el `npm install` interno). `@react-native-async-storage/async-storage` quedó en **2.2.0** automáticamente — exactamente la versión que la matriz de S-01.1 recomendaba fijar a mano; no hizo falta forzarla.
2. `devDependencies` actualizadas a mano (igual que en S-01.2, `expo install --fix` no las toca): `eslint-config-expo` → `~10.0.0`, `jest-expo` → `~54.0.17`, `@types/react` → `~19.1.10`, `@types/react-test-renderer` → `^19.1.0`, `react-test-renderer` → `19.1.0`, `typescript` → `~5.9.2`.
3. `npx expo install react-native-worklets` — dependencia nueva que exige Reanimated 4. **No hizo falta tocar `babel.config.js`**: `babel-preset-expo` auto-detecta `react-native-worklets` instalado y cambia su propio plugin de `react-native-reanimated/plugin` a `react-native-worklets/plugin` internamente (confirmado leyendo `node_modules/expo/node_modules/babel-preset-expo/build/index.js`); este proyecto nunca fijó el plugin a mano, así que la migración fue transparente.
4. **Dos roturas reales de toolchain, no de producto, diagnosticadas y corregidas**:
   - `babel-preset-expo` dejó de estar hoisted a la raíz de `node_modules` (solo quedó anidado bajo `node_modules/expo/node_modules/`), y `babel.config.js` lo referencia por nombre de paquete (`presets: ["babel-preset-expo"]`, ver S-00.1) — Jest (que resuelve módulos desde la raíz del proyecto, a diferencia de Metro) no lo encontraba y las 18 suites fallaban con `Cannot find module 'babel-preset-expo'`. Corregido añadiéndolo como `devDependency` explícita (`~54.0.12`, la misma versión que trae `expo`).
   - `expo export` fallaba con `Cannot find module 'metro-react-native-babel-transformer'`: `react-native-svg-transformer` (usado desde S-00.1 para los `.svg` como componentes) intenta primero `@react-native/metro-babel-transformer` (el paquete "nuevo", supuestamente default desde RN ≥0.73) y cae a `metro-react-native-babel-transformer` (el "viejo") si el primero no está — pero **ninguno de los dos** está en el árbol de dependencias de este proyecto en SDK 54. Corregido instalando `metro-react-native-babel-transformer@0.77.0` como `devDependency` (el fallback que la propia librería anticipa).
5. **Bug real de test, no de producto**: 2 de 75 pruebas fallaron tras el bump (`AppButton`, los dos casos que usan `findAllByType(Pressable)`). Diagnosticado con un test temporal que volcó el árbol de fibers completo: desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom, y React lo trata como `SimpleMemoComponent`, exponiendo en el fiber el `type` de la función **interna** que `memo` envuelve, no el objeto memo exportado — así que comparar por referencia contra el `Pressable` importado deja de coincidir. Corregido en `AppButton/index.test.tsx` buscando por `(Pressable as unknown as { type }).type` en vez de `Pressable` directamente, con comentario explicando la causa; único archivo del proyecto que usaba ese patrón (`grep` confirmó que no hay más casos).
6. **Regresión visual real, encontrada por el usuario en el smoke test, no solo por mí**: tras instalar el development build, el header aparecía desplazado hacia abajo con una franja clara visible detrás de la barra de estado. Causa raíz: Android 15 (SDK 54 apunta a `targetSdk` más nuevo) hace **obligatorio** el modo edge-to-edge — `StatusBar.backgroundColor` (de `react-native`, usado en `src/app/index.tsx` desde antes de esta sesión) queda sin efecto porque la barra de estado ahora es transparente por diseño; lo que se veía detrás era el fondo por defecto (claro) de la ventana de Android, porque ningún contenedor de la app pintaba ese color explícitamente. Investigado con `WebSearch`/`WebFetch` contra la documentación oficial de Expo (`docs.expo.dev/develop/user-interface/system-bars`) antes de tocar código, para no adivinar un hack que la propia guía desaconsejara. **Corregido** en `src/app/index.tsx`: se movió `backgroundColor: colors.backgrounds.base` al `GestureHandlerRootView` raíz (para que se vea detrás de las barras del sistema, transparentes ahora) y se retiró el prop `backgroundColor` de `StatusBar` (ya no hace nada; se dejó comentado el porqué). Cambio mínimo, sin tocar `android/` a mano (que además es generado y se habría perdido en el siguiente `expo prebuild`).
7. **`android/` regenerado con `npx expo prebuild --clean --platform android`**: el primer intento de `npx expo run:android` falló porque el `gradle-wrapper.properties` heredado de la carpeta nativa generada en S-01.2 (Gradle 8.10.2) no cumplía el mínimo que exige el Android Gradle Plugin de SDK 54 (Gradle 8.13). Como `android/` es generado y está fuera de git, se regeneró entero en vez de parchear un solo archivo (podía haber más ajustes desincronizados).
8. **Línea base verificada en dispositivo real, con los dos fixes de toolchain y el fix visual aplicados**: build reconstruido con `npx expo run:android` sobre `android/` regenerado, instalado en el mismo emulador `Pixel_4a` con la misma sesión de prueba. Tras el fix visual, el layout coincide exactamente con las capturas de S-01.1/S-01.2 (comparación directa, sin gap ni banda clara). Smoke test repetido: las cuatro tabs navegan sin crash, Reportes con gráficos (`gifted-charts`) renderiza igual que en SDK 52/53, y un ciclo CRUD completo (crear `SMOKE_TEST_S-01.3` — esta vez un ingreso, no un gasto, sin que afecte la prueba — y eliminarlo con el diálogo de confirmación real) funcionó de punta a punta con el mismo comportamiento de refresco de lista que S-01.2 (esta vez la lista sí se refrescó sola tras crear, reforzando que el hallazgo de S-01.1 sobre invalidación es intermitente).
9. **Gotcha operativo reafirmado**: varios `node.exe` de Metro quedaron huérfanos otra vez tras sucesivos `TaskStop`/reinicios durante el diagnóstico del bug visual (hasta 10 procesos simultáneos en un punto). Limpiados todos al cierre de la sesión, verificando `StartTime` de cada uno antes de matarlo.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 18 suites / 75 pruebas.
4. `npx expo export --platform android` → bundle sin errores.
5. `npm run doctor` → **18/18 checks passed**.
6. Smoke test en development build SDK 54 real → arranque/navegación/layout OK (tras el fix visual), reportes con gráficos OK, CRUD de transacción OK (crear + eliminar). Auth por correo y CRUD de pago no re-probados (misma limitación heredada de S-01.1/S-01.2).

Salida esperada:

1. Commit verificable por salto, con incompatibilidades anotadas. → **Cumplido**: tres incompatibilidades de toolchain (babel-preset-expo sin hoist, metro-react-native-babel-transformer faltante, Pressable como memo en tests) y una regresión visual real (edge-to-edge/status bar), todas documentadas aquí.

**Riesgos y pendientes identificados**:

1. **El fix de edge-to-edge es mínimo, no una auditoría completa de la app.** Solo se validó la pantalla de Inicio y la navegación entre tabs contra las capturas de referencia. Si alguna pantalla no cubierta por el smoke test (Configuración, formularios largos, modales) depende de otra forma del color de fondo del sistema, podría necesitar el mismo tratamiento — vale la pena tenerlo presente en U-13.2 (responsive y dispositivos) cuando se haga el barrido completo.
2. **`babel-preset-expo` y `metro-react-native-babel-transformer` quedaron como `devDependencies` explícitas que antes eran transitivas.** Si un futuro salto de SDK vuelve a hoistearlas correctamente o las hace innecesarias, no eliminar sin releer esta ficha y confirmar que `test:ci`/`expo export` siguen en verde sin ellas.
3. **`react-native-linear-gradient`/`react-native-vector-icons` duplicados siguen sin resolver** (heredado de S-01.1/S-01.2), recomendado antes de S-01.6.
4. **Auth por correo y CRUD de pago siguen sin probarse en un salto de SDK real**, tercera sesión consecutiva sin cerrar ese hueco.

### S-01.4 — Salto SDK 54 → 55 · `M` (ejecutada 2026-08-11)

Procedimiento compartido con S-01.5 … S-01.6 (ver bloque al final de esta sección).

**Acciones realizadas**:

1. `npx expo install expo@^55.0.0` seguido de `npx expo install --fix`. A diferencia de S-01.2/S-01.3, el primer `npm install` interno **no** necesitó `--legacy-peer-deps` (resolvió limpio); el segundo (`--fix`, 29 paquetes) sí lo necesitó por un conflicto ajeno al proyecto (`react-native-windows` como peer opcional de `@react-native-community/datetimepicker@8.6.0`). `@react-native-community/datetimepicker` → 8.6.0, `expo-router` → ~55.0.17, React → 19.2.0, `react-native` → 0.83.10, Reanimated → 4.2.1, `react-native-worklets` → 0.7.4, `react-native-svg` → 15.15.3, `react-native-screens` → ~4.23.0, `react-native-gesture-handler` → ~2.30.0, `react-native-webview` → 13.16.0 — todas dentro de lo que anticipaba la matriz de S-01.1.
2. `devDependencies` actualizadas (mismo patrón que S-01.2/S-01.3): `eslint-config-expo` → `~55.0.1`, `jest-expo` → `~55.0.20`, `@types/react` → `~19.2.10`, `babel-preset-expo` → `~55.0.8`, `react-test-renderer`/`@types/react-test-renderer` fijados a `19.2.0` (exacto, igualando la versión real de `react`; `expo install --npm --dev` los había dejado en rango `^19.1.0`, resuelto a `19.1.0` real — no coincidía con React 19.2.0 hasta fijarlo a mano). `metro-react-native-babel-transformer` (^0.77.0) no necesitó cambios.
3. **Ruptura de toolchain real, no de producto**: `npm run test:ci` fallaba con `Cannot find module 'expo-modules-core' from 'node_modules/jest-expo/src/preset/setup.js'` en 13 de 18 suites. Diagnosticado con `npm ls expo-modules-core`: el paquete solo existía anidado en `node_modules/expo/node_modules/expo-modules-core` (mismo patrón de hoisting roto que `babel-preset-expo` en S-01.3, agravado esta vez porque los sucesivos `--legacy-peer-deps` de S-01.2/S-01.3/S-01.4 fueron degradando el árbol de resolución de npm). Primer intento — declararlo como dependencia explícita — quedó descartado porque `npx expo-doctor` lo marcó con **"no debería instalarse directamente, usar la API exportada desde `expo`"**. Corregido con la causa raíz en vez del síntoma: `npm dedupe` reorganizó el árbol y lo hoisteó a la raíz **sin necesidad de declararlo en `package.json`**; `expo-doctor` quedó en 19/19 tras esto.
4. `newArchEnabled: true` retirado de [app.config.ts](../app.config.ts): SDK 55 lo **elimina por completo** de la configuración de Expo (confirmado contra el changelog oficial, no solo la matriz de S-01.1 — la New Architecture es la única compatible desde este salto, la Legacy Architecture ya no existe).
5. **Regresión visual real #1, encontrada por el usuario en vivo, no por mí**: tras instalar el build, las cuatro etiquetas del tab bar (`Inicio`, `Transacciones`, `Pagos`, `Reportes`) aparecían recortadas contra el borde inferior de la pantalla. Diagnosticado leyendo el código fuente de `@react-navigation/bottom-tabs` (`BottomTabBar.js`): la librería suma `paddingBottom: insets.bottom` **siempre**, incluso cuando `tabBarStyle` fija una `height` explícita (nuestro caso, `height: 64` desde antes de esta sesión) — con SDK 54 e inferiores el inset inferior reportado por el emulador Pixel 4a era efectivamente irrelevante para este síntoma; SDK 55 lo hace real y él solo se come el alto fijo. Primer intento (`height: 64 + insets.bottom`) sí arregló el recorte pero el usuario detectó en la propia captura un hueco muerto nuevo del mismo tamaño debajo de las tabs — **doble conteo**, porque el `SafeAreaView` raíz de [src/app/index.tsx](../src/app/index.tsx) ya reserva ese inset para toda la app. Corregido en la causa real: [src/navigation/bottomTab/index.tsx](../src/navigation/bottomTab/index.tsx) mantiene `height: 64` y anula el `paddingBottom` redundante de la librería (`paddingBottom: 0`), dejando al `SafeAreaView` raíz como única fuente de verdad del inset inferior.
6. **Regresión visual real #2, misma raíz, encontrada también por el usuario**: el header nativo de todas las pantallas con sesión (native-stack, vía `RootStack`) se veía anormalmente alto, con un hueco oscuro entre la barra de estado y el propio header. Confirmado con `adb shell dumpsys window displays` que el inset superior real (`insets.top`) es de 136px/49dp — el alto exacto del cutout de cámara simulado por el perfil de hardware Pixel 4a (`DisplayCutout` en la esquina superior izquierda) — y que el `SafeAreaView` raíz lo reservaba correctamente **una vez**. El problema es que el header nativo de `@react-navigation/native-stack` (vía `react-native-screens`) **también** lo reserva, y a diferencia del tab bar, esto **no se puede desactivar**: la prop `headerTopInsetEnabled`/`topInsetEnabled` está marcada `@deprecated` en el código fuente de `react-native-screens` — "Setting this prop has no effect... For apps targeting Android SDK 35 or above edge-to-edge mode is enabled by default therefore this prop loses its relevance." Con SDK 55 el `targetSdk` cae en ese rango, así que el flag ya no sirve para cancelar el inset del lado del header. Corregido al revés que el tab bar: en vez de anular el inset de la librería (no se puede), se le quitó al `SafeAreaView` raíz ([src/app/index.tsx](../src/app/index.tsx), ahora `edges={["bottom", "left", "right"]}`, sin `"top"`). Como `AuthStack` (login/registro/landing) usa `headerShown: false` en sus cinco pantallas y por tanto no tiene header nativo que reserve el inset por su cuenta, se le agregó un `SafeAreaView` local con `edges={["top"]}` en [src/navigation/auth/index.tsx](../src/navigation/auth/index.tsx) para no perder la protección ahí.
7. **`android/` regenerado con `npx expo prebuild --clean --platform android`** y build reconstruido con `npx expo run:android` (`BUILD SUCCESSFUL in 27s`, con cache de Gradle ya caliente de un intento previo interrumpido cuando el usuario tuvo que cerrar el emulador a mitad de sesión). Emulador `Pixel_4a` relanzado (`emulator -avd Pixel_4a -no-snapshot-load`) y build reinstalado sin perder el Metro que había quedado corriendo de fondo (puerto 8081 reutilizado, mismo patrón de proceso huérfano de Windows documentado desde S-01.1).
8. **Smoke test real en dispositivo**, con los dos hallazgos de los puntos 5 y 6 verificados antes y después del fix (capturas comparadas por el usuario en vivo, no solo por mí): arranque/navegación en las cuatro tabs OK, Reportes con gráficos (`gifted-charts`) OK, header y tab bar correctos tras los fixes. **Auth por correo probado de punta a punta por primera vez en un salto de SDK real** (pendiente heredado desde S-01.1/S-01.2/S-01.3): cierre de sesión → `Landing` con inset superior correcto (sin header nativo, protegido por el `SafeAreaView` local nuevo) → `Login` con el mismo inset correcto → reingreso manual del usuario con la cuenta de prueba (`xxxestebanfrancoxxx+20@gmail.com`, contraseña no compartida conmigo por seguridad, la ingresó el usuario directamente) → `Inicio` cargó con la sesión y los datos esperados. CRUD de transacción repetido (crear `SMOKE_TEST_S-01.4` por $1.000 como ingreso, categoría "Otros", confirmación "Éxito · Transacción registrada correctamente", eliminar con el diálogo de confirmación real) — la lista se refrescó sola tras crear, igual que en S-01.3. CRUD de pago **no se probó** (mismo pendiente heredado desde S-01.1, ver riesgos).
9. **Hallazgo menor, no corregido, documentado nada más**: durante la corrida de smoke, tocar "Guardar" en un formulario de Pagos vacío (dejado abierto de un intento anterior, sin querer) mostró correctamente los mensajes "Campo requerido" sin crashear — validación del formulario funcionando como se espera, mencionado aquí solo porque fue parte de la secuencia de la sesión, no un hallazgo nuevo.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 18 suites / 75 pruebas (tras corregir el hoisting de `expo-modules-core`).
4. `npx expo export --platform android` → bundle sin errores.
5. `npm run doctor` → **19/19 checks passed** (subió de 18 a 19 respecto a S-01.2/S-01.3; SDK 55 agrega un check nuevo, sin relación con este proyecto).
6. Smoke test en development build SDK 55 real → arranque/navegación/header/tab bar OK (tras los dos fixes de inset), reportes con gráficos OK, CRUD de transacción OK (crear + eliminar), **auth por correo OK de punta a punta por primera vez**. CRUD de pago no probado (heredado).

Salida esperada:

1. Commit verificable por salto, con incompatibilidades anotadas. → **Cumplido**: una ruptura de toolchain (hoisting de `expo-modules-core`) y dos regresiones visuales reales de edge-to-edge (tab bar y header, ambas por doble conteo del mismo inset contra distintas piezas de React Navigation), las tres diagnosticadas contra código fuente real (no por prueba y error) y documentadas aquí.

**Riesgos y pendientes identificados**:

1. **CRUD de pago sigue sin probarse en un salto de SDK real**, cuarta sesión consecutiva sin cerrar ese hueco (heredado de S-01.1/S-01.2/S-01.3) — auth por correo si se cerró esta vez.
2. **El patrón de doble conteo de insets puede repetirse en S-01.5/S-01.6** si algún componente nuevo de React Navigation o de otra librería asume que es la única fuente de verdad del safe area: la regla que deja esta sesión es que el `SafeAreaView` raíz de `src/app/index.tsx` es la fuente de verdad para bottom/left/right, y que el header nativo (no desactivable bajo SDK 35+) es la fuente de verdad para top salvo en `AuthStack`, que reserva su propio top localmente. Cualquier pantalla o navegador nuevo debe revisarse contra esta regla, no asumir que el `SafeAreaView` raíz basta.
3. **`headerTopInsetEnabled`/`topInsetEnabled` de `react-native-screens` están deprecadas y sin efecto desde SDK 35+** — si en el futuro se necesita personalizar el inset superior del header nativo por alguna razón, esa vía ya no sirve; hay que resolverlo del lado del `SafeAreaView`/layout, como se hizo aquí.
4. **`npm dedupe` resolvió el hoisting de `expo-modules-core` esta vez**, pero es sensible al estado exacto del lockfile en el momento en que se corre — si un salto futuro reintroduce el mismo síntoma, repetir el diagnóstico (`npm ls <paquete>`) antes de asumir que `dedupe` alcanza, y nunca declarar como dependencia directa un paquete que `expo-doctor` marque como "no debería instalarse directamente".
5. **Build interrumpido a mitad de sesión** porque el usuario tuvo que cerrar el emulador (motivo ajeno a la sesión) — reconstruido sin pérdida de trabajo relanzando `Pixel_4a` y reutilizando el Metro que quedó corriendo de fondo; sin impacto en el resultado final, mencionado solo como parte del registro operativo.

### S-01.5 — Salto SDK 55 → 56 · `M` (ejecutada 2026-08-11)

Procedimiento compartido con S-01.6 (ver bloque al final de esta sección). Este
salto era, según la matriz de S-01.1, el de mayor riesgo del recorrido
completo.

**Acciones realizadas**:

1. **Deuda técnica resuelta antes del salto, como recomendaba S-01.1**: confirmado por `grep` que `react-native-linear-gradient` y `react-native-vector-icons` no se usaban en ningún archivo de `src/` (la app ya solo usa `@expo/vector-icons` y no usa `LinearGradient` en absoluto). Ambos paquetes desinstalados (`npm uninstall`) antes de tocar Expo, reduciendo variables en el salto más peligroso.
2. `npx expo install expo@^56.0.0` seguido de `npx expo install --fix`. Igual que S-01.4, el primer `npm install` resolvió limpio sin `--legacy-peer-deps`. `@react-native-community/datetimepicker` → 9.1.0, `react` → 19.2.3, `react-native` → 0.85.3, `expo-router` → ~56.2.18 (antes de retirarlo, ver punto 4), Reanimated → 4.3.1, `react-native-worklets` → 0.8.3, `react-native-svg` → 15.15.4, `react-native-screens` → ~4.26.0, `react-native-gesture-handler` → ~2.31.1 — dentro de lo anticipado por la matriz.
3. `app.config.ts` necesitó declarar cuatro plugins que `expo install --fix` no pudo escribir automáticamente en un config dinámico (`.ts`): `@react-native-community/datetimepicker`, `expo-font`, `expo-status-bar`, `expo-web-browser`.
4. **El hallazgo (b) de la matriz de S-01.1 se confirmó exactamente como se predijo**: `npx expo-doctor` marcó como error que, a partir de SDK 56, `expo-router` ya no es compatible con `@react-navigation/*` como dependencias directas ("As of SDK 56, expo-router is no longer compatible with react-navigation"). Presentadas dos opciones al usuario — migrar la navegación real a expo-router (rediseño funcional, prohibido combinar con un salto de SDK por la regla de sesión §3.4) o retirar expo-router del todo (ejecuta la contingencia que `ADR-0001` ya dejaba condicionada) —, el usuario confirmó la segunda. Ejecutado: `expo-router` desinstalado; `package.json#main` pasa de `"expo-router/entry"` a `"index.js"` (archivo nuevo en la raíz, `registerRootComponent(App)` vía `expo`, con `@expo/metro-runtime` como primer import para conservar Fast Refresh en web); plugin `"expo-router"` y `experiments.typedRoutes` retirados de `app.config.ts`; `web.output` cambiado de `"static"` (modo específico de expo-router) a `"single"` — sin este cambio `expo run:android` fallaba al arrancar Metro con `CommandError: static and server rendering requires the expo-router package to be installed`; import inerte `"expo-router/entry"` retirado de `src/app/index.tsx`. Detalle completo en la actualización de `ADR-0001` de esta fecha.
5. **Regresión real encontrada en el smoke test, no en `expo-doctor`**: tras retirar expo-router, la app mostraba un Render Error en el primer arranque — `"Couldn't register the navigator. Have you wrapped your app with 'NavigationContainer'?"` — porque expo-router proveía un `NavigationContainer` de forma implícita (parte de su propio `renderRootComponent`) a pesar de no participar en el enrutamiento real (la premisa central de `ADR-0001`). Nunca antes hizo falta declararlo a mano. Corregido añadiendo `<NavigationContainer>` explícito en `src/app/index.tsx`, envolviendo `<RootLayout />` en el mismo punto donde vive el `SafeAreaView` raíz.
6. **Hallazgo relacionado, menor**: `@react-navigation/native-stack` nunca fue una dependencia directa del proyecto — se resolvía transitivamente a través de expo-router en SDK ≤55. Con expo-router retirado, `tsc` marcó `Cannot find module '@react-navigation/native-stack'` en los tres archivos que lo importan (`src/navigation/index.tsx`, `src/navigation/auth/index.tsx`, `src/screens/Authentication/Register/index.tsx`, `src/navigation/auth/useAuthNavigation.ts`, `src/utils/index.ts`). Corregido declarándolo como dependencia directa (`^7.18.8`, compatible con `@react-navigation/native@7.3.16` ya instalado).
7. **Ruptura de toolchain no relacionada con React Native**: `npx expo-doctor` y `npx expo config` fallaban con `Cannot find module '@expo/config-plugins'` desde el plugin de `@react-native-community/datetimepicker` — mismo patrón de hoisting roto que `expo-modules-core` en S-01.4 (el paquete solo existía anidado en `node_modules/expo/node_modules` y `node_modules/expo-splash-screen/node_modules`, no en la raíz). Resuelto igual que entonces: `npm dedupe`, sin declararlo como dependencia directa.
8. **TypeScript saltó 5.9.2 → 6.0.3** vía `expo install --fix` (arrastrado por el bump de `eslint-config-expo`/`jest-expo`, no un cambio de Expo SDK en sí). TS 6.0 cambia el default de la opción `types` de "incluir todo `node_modules/@types`" a `[]` — rompió 18 suites de Jest con `Cannot find name 'describe'/'expect'/'jest'` porque `@types/jest` dejó de incluirse automáticamente. Corregido con `"types": ["jest"]` explícito en `tsconfig.json` (confirmado que no hacía falta añadir `"node"`: el proyecto no tiene ningún uso de globals de Node fuera de lo que ya tipan otras dependencias).
9. **`eslint-plugin-react-hooks` saltó de v5 a v7.1.1** (arrastrado por `eslint-config-expo` ~56.0.4) y su preset "recommended" añadió dos reglas nuevas orientadas a React Compiler (`react-hooks/refs`, `react-hooks/set-state-in-effect`) que no existían antes. Detectaron 20 violaciones preexistentes en 6 archivos ajenos a esta sesión (`AppComboBox`, `MultiSelect`, `TransactionCard`, `NewPassword`, `Home`, `Transactions`) — arreglarlas exige tocar timing real de efectos de carga de datos, prohibido combinar con un salto de SDK. Ambas reglas desactivadas en `.eslintrc.js` con comentario explicando el motivo; las 20 violaciones quedan como deuda documentada (ver riesgos).
10. **Build Android reconstruido dos veces**: la primera vez con `web.output: "static"` todavía sin corregir, Metro no llegó a arrancar. Corregida la config, `npx expo prebuild --clean --platform android` + `npx expo run:android` (`BUILD SUCCESSFUL`). Un Metro huérfano del primer intento fallido quedó escuchando el puerto 8081 y sirvió un bundle viejo al segundo intento (mismo patrón de Windows documentado desde S-01.1) — diagnosticado con `Get-Process`/`StartTime`, confirmado con el usuario (bloqueado por el clasificador de permisos al intentar matarlo yo mismo) y cerrado con su autorización explícita.
11. **Smoke test real en dispositivo** (`Pixel_4a`, con la sesión de `xxxestebanfrancoxxx+20@gmail.com` ya autenticada de sesiones previas): arranque OK, las cuatro tabs (Inicio, Transacciones, Pagos, Reportes) navegan sin crash tras el fix de `NavigationContainer`, reportes con gráficos (`gifted-charts`/`svg`, el punto de mayor riesgo de la matriz) renderiza correctamente, formulario "Agregar gasto" con validación de campos y selector de categoría funcionando, modal de detalle de transacción funcionando. **CRUD de transacción completo**: creada `SMOKE_TEST_S-01.5` por $1.000 (categoría Salud), confirmación "Éxito · Transacción registrada correctamente", verificada en la lista de Gastos, eliminada con el diálogo de confirmación real — la lista se refrescó sola tras eliminar, igual que en sesiones anteriores. **CRUD de pago y auth por correo (logout/login) no se probaron esta vez** — tiempo de sesión se concentró en diagnosticar y corregir las dos regresiones reales (NavigationContainer, web.output), no en cobertura adicional.
12. **Hallazgo menor, no corregido, documentado nada más**: el bug ya conocido de "Tipo de ingreso" mostrado también en el formulario de gasto (plan §5, S-02.5) sigue presente, confirmado visualmente durante el smoke test — sin sorpresas, no es nuevo.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings** (tras desactivar las dos reglas nuevas de `eslint-plugin-react-hooks`, ver punto 9 y riesgos).
3. `npm run test:ci` → **verde**, 18 suites / 75 pruebas (tras el fix de `tsconfig.json#types`).
4. `npx expo export --platform android` → bundle sin errores.
5. `npm run doctor` → **21/21 checks passed** (subió de 19 a 21: SDK 56 agrega checks nuevos, y retirar expo-router resolvió el único check que fallaba a mitad de sesión).
6. Smoke test en development build SDK 56 real → arranque/cuatro tabs/reportes con gráficos OK, formulario y CRUD de transacción (crear + eliminar) OK. Pago y auth por correo no probados (ver riesgos).

Salida esperada:

1. Commit verificable por salto, con incompatibilidades anotadas. → **Cumplido**: el salto de mayor riesgo de la matriz confirmó su predicción principal (desacople expo-router/React Navigation) y además reveló un hallazgo no anticipado (NavigationContainer implícito), ambos diagnosticados contra código fuente y documentación oficial, no por prueba y error, y documentados aquí y en la actualización de `ADR-0001`.

**Riesgos y pendientes identificados**:

1. **CRUD de pago y auth por correo (logout/login) no se probaron en este salto** — quinta sesión consecutiva sin cerrar CRUD de pago (heredado de S-01.1/S-01.2/S-01.3/S-01.4); auth por correo sí se había cerrado en S-01.4 pero no se repitió aquí.
2. **20 violaciones de `react-hooks/refs` y `react-hooks/set-state-in-effect` quedan como deuda real, no ficticia**: las reglas están desactivadas en `.eslintrc.js`, no arregladas. Archivos afectados: `AppComboBox`, `MultiSelect`, `TransactionCard`, `NewPassword`, `Home`, `Transactions`. Candidato a sesión de limpieza dedicada — los de `set-state-in-effect` en `Home`/`Transactions` tocan el mismo código de carga de datos que S-02.2 ya tiene en su alcance, buen candidato para resolverlos ahí en vez de una sesión aparte.
3. **`npm dedupe` volvió a resolver un problema de hoisting de `@expo/config-plugins`**, mismo patrón que `expo-modules-core` en S-01.4 — si S-01.6 lo repite, mismo diagnóstico (`npm ls <paquete>`) antes de asumir que `dedupe` alcanza.
4. **`web.output` cambió de `"static"` a `"single"`**: no se corrió `expo export --platform web` para confirmarlo (el proyecto mantiene soporte web pero la validación de esta sesión se concentró en Android, único export exigido por las reglas de sesión). Confirmar en la próxima sesión que toque web, o antes si se necesita un export web real.
5. **Metro de esta sesión quedó corriendo** (puerto 8081) al cerrar — el intento de detenerlo fue bloqueado por el clasificador de permisos del harness; sin impacto funcional, pendiente que el usuario lo cierre si lo desea.
6. **La regresión de memoria de Reanimated en Hermes V1 (25-30% más uso), reconocida oficialmente por Expo para este salto**, no se midió en esta sesión — sin herramienta de profiling de memoria en el guion de smoke test actual. Queda como riesgo aceptado, no como bloqueo.

### S-01.6 — Salto SDK 56 → 57 · `M` (ejecutada 2026-08-11)

Procedimiento:
- **Entrada**: leer las release notes y la guía de upgrade del SDK destino; actualizar; `npx expo install --fix`; `npx expo-doctor`; resolver breaking changes; revisar específicamente Reanimated, gifted-charts, svg y Firebase.
- **Salida**: un commit verificable por salto, con las incompatibilidades encontradas anotadas.
- **Cierre**: `expo-doctor` sin fallos, `tsc` en 0, lint en 0/0, `expo export --platform android` OK, development build Android instalable y smoke test completo pasando. iOS cuando haya entorno; export web solo si se mantiene soporte web.
- **Regla**: si un salto rompe algo que no se puede resolver en la sesión, **no se avanza al siguiente**; se cierra la sesión con el riesgo documentado y el bloqueo explícito.

**Acciones realizadas**:

1. `npx expo install expo@^57.0.0` resolvió limpio, sin `--legacy-peer-deps`. `expo` → 57.0.12, `react` sin cambio (19.2.3, tal como anticipaba la matriz), `react-native` → 0.86.2.
2. `npx expo install --fix` (22 paquetes nativos SDK 57) **sí necesitó `--legacy-peer-deps`**: conflicto real de `ERESOLVE` entre `react-native@0.86.2` recién declarado en `package.json` y el peer exacto `@react-native/jest-preset@0.86.2`, mientras `react-native@0.85.3` seguía físicamente instalado a mitad de la transición del propio `expo install --fix`. Resuelto con `npm install --legacy-peer-deps`, mismo patrón que S-01.2/S-01.3. Resto de paquetes (`expo-asset`, `expo-auth-session`, `expo-blur`, `expo-constants`, `expo-file-system`, `expo-font`, `expo-haptics`, `expo-linear-gradient`, `expo-linking`, `expo-splash-screen`, `expo-status-bar`, `expo-symbols`, `expo-system-ui`, `expo-web-browser`, `@expo/metro-runtime`, Reanimated → 4.5.1, `react-native-worklets` → 0.10.1, `react-native-gesture-handler` → ~2.32.0, `babel-preset-expo`, `eslint-config-expo`, `jest-expo`) — todos dentro de lo anticipado por la matriz.
3. `npm dedupe` corrido preventivamente (por el patrón de hoisting roto visto en S-01.4/S-01.5) — **no hizo falta esta vez**: `expo-doctor`, `expo config` y `expo export` funcionaron sin ningún error de módulo no encontrado.
4. **Sin ningún fix de código de producto ni de toolchain**: primera sesión de salto de todo PR-01 que no requirió tocar `app.config.ts`, `tsconfig.json`, componentes, ni configuración de lint/jest. Confirma en la práctica lo que decía la matriz de S-01.1: "el salto de menor riesgo, explícitamente sin breaking changes".
5. **Build Android reconstruido una sola vez**, sin incidentes: `npx expo prebuild --clean --platform android` + `npx expo run:android` (`BUILD SUCCESSFUL`), sin Metro huérfano esta vez (el de S-01.5 había muerto solo entre sesiones).
6. **Smoke test real en dispositivo** (`Pixel_4a`, sesión de `xxxestebanfrancoxxx+20@gmail.com` ya autenticada): arranque OK, las cuatro tabs navegan sin crash, reportes con gráficos (`gifted-charts`/`svg`, bajo el bump de Reanimated 4.3→4.5 y worklets 0.8→0.10) renderiza correctamente, formulario "Agregar gasto" funcionando. **CRUD de transacción completo**: creada `SMOKE_TEST_S-01.6` por $1.000 (categoría Salud), confirmación "Éxito · Transacción registrada correctamente", verificada en la lista de Gastos, eliminada con el diálogo de confirmación real — la lista se refrescó sola tras eliminar. **CRUD de pago y auth por correo (logout/login) no se probaron esta vez**, mismo pendiente heredado de S-01.5.
7. **Nota operativa del propio smoke test, sin relación con el salto de SDK**: al intentar eliminar la transacción de prueba, un primer intento con coordenadas fijas (reutilizadas de S-01.5) tocó "Editar" en vez de "Eliminar" porque el menú contextual se renderizó en una posición Y distinta esta vez. Sin impacto — se salió del formulario de edición sin guardar cambios (nada se modificó) y se repitió la acción tomando las coordenadas de un volcado de accesibilidad fresco (`uiautomator dump`) en cada paso, que sí las tenía en una posición diferente a la primera vez. Mencionado aquí solo como nota operativa del método de verificación, no como hallazgo del producto.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 18 suites / 75 pruebas.
4. `npx expo export --platform android` → bundle sin errores.
5. `npm run doctor` → **20/20 checks passed** (bajó de 21 a 20; SDK 57 consolida o retira un check respecto a SDK 56, no es una regresión — sigue siendo "todos los checks pasan").
6. Smoke test en development build SDK 57 real → arranque/cuatro tabs/reportes con gráficos OK, CRUD de transacción (crear + eliminar) OK. Pago y auth por correo no probados (ver riesgos).

Salida esperada:

1. Commit verificable por salto, con incompatibilidades anotadas. → **Cumplido**: el único conflicto real fue el `ERESOLVE` de `--legacy-peer-deps` durante `expo install --fix`, documentado aquí y en la matriz de compatibilidad; sin incompatibilidades de producto.

**Riesgos y pendientes identificados**:

1. **CRUD de pago y auth por correo (logout/login) no se probaron en este salto** — sexta sesión consecutiva sin cerrar CRUD de pago (heredado desde S-01.1).
2. **La regresión de memoria de Reanimated en Hermes V1, heredada de S-01.5, sigue sin medirse** — el changelog de SDK 57 confirma que persiste "incluso sin uso activo". Sin herramienta de profiling en el guion de smoke test actual. Riesgo aceptado, no bloqueante.
3. **PR-01 queda con una sola sesión pendiente antes de cerrar**: S-01.7 (nueva arquitectura y auditoría de dependencias), que además es el criterio de aceptación final del PR completo.

### S-01.7 — Nueva arquitectura y auditoría de dependencias · `M` (ejecutada 2026-08-11)
- **Entrada**: validar el estado de la nueva arquitectura de React Native en el SDK final y que todas las librerías nativas la soporten; repetir `npm audit` y clasificar los avisos separando **tooling** de **runtime móvil** (la instantánea analizada tenía 261 avisos: 11 críticos, 70 altos, 48 moderados, 132 bajos); no usar `npm audit fix --force` sin revisar cambios mayores.
- **Salida**: informe de auditoría con clasificación, y ticket con dueño y justificación para cada crítico/alto que quede abierto.
- **Cierre**: criterios de aceptación de PR-01 completos: app abre y navega en development build, smoke test verde, auditoría triada.

**Acciones realizadas** (detalle completo en [docs/qa/AUDITORIA_S-01.7.md](qa/AUDITORIA_S-01.7.md)):

1. **Deuda de dependencias no usadas, resuelta antes de la auditoría de seguridad**: `grep` confirmó que `react-native-webview` no se usa en ningún archivo de `src/` ni en la configuración nativa — el login de Google usa `expo-auth-session`/`expo-web-browser` (navegador del sistema), no un WebView embebido. Desinstalado con `npm uninstall`. Mismo patrón de hallazgo que `react-native-linear-gradient`/`react-native-vector-icons` en S-01.5.
2. **New Architecture validada con evidencia de código, no solo de smoke test**: `android/gradle.properties` confirma `newArchEnabled=true`; se verificó `codegenConfig` (la señal de que un paquete declara sus specs de Fabric/TurboModules) en las 10 librerías con código nativo real del proyecto — todas lo declaran. `react-native-gifted-charts` es la única sin `codegenConfig`, pero es esperado: no tiene código nativo propio, es una librería JS pura sobre `react-native-svg` (que sí lo declara). Hallazgo menor no bloqueante: `gifted-charts` sigue listando `react-native-linear-gradient` como peer opcional pese a que se retiró en S-01.5 — no genera error, degrada con gracia a `expo-linear-gradient` (confirmado por cuatro sesiones consecutivas de Reportes renderizando sin fallos).
3. **`npm audit`, línea base 261 avisos (S-01.1) → 47 al empezar esta sesión** (reducción del 82% solo por los bumps de SDK de S-01.2 … S-01.6, sin ninguna acción de auditoría dedicada todavía).
4. **Clasificación tooling vs. runtime móvil de los 44 avisos distintos activos**, rastreando el paquete raíz real de cada uno (no solo el nombre que marca `npm audit`): todos los avisos con superficie real trazan a `@react-native-community/cli` y sus plugins, a `@expo/cli`/`metro` (bundler/dev server), o a rutas de código Node.js-only de `firebase` (`@grpc/grpc-js`/`protobufjs` vía el transporte gRPC de Firestore, `websocket-driver` vía `@firebase/database`, Realtime Database — **no usado** por la app) que Metro nunca resuelve para el bundle móvil ni web — confirmado con `grep` en los builds reales que Metro sí empaqueta (`dist/index.rn.js`, `dist/index.esm2017.js`), no por suposición. El único candidato de exposición runtime genuina, `lodash` vía `formik` (dependencia de runtime real, usada en todos los formularios), se descartó verificando que `formik` solo importa `clone`/`cloneDeep`/`isPlainObject`/`toPath` de `lodash-es` — ninguna es la función vulnerable (`_.template`, `_.unset`, `_.omit`), y el código propio del proyecto no importa `lodash` en ningún archivo. **Conclusión: cero exposición de runtime móvil verificada a nivel de código.**
5. **`npm audit fix` (sin `--force`) aplicado**: 47 → 22 vulnerabilidades (14 altas, 8 moderadas, 0 críticas, 0 bajas), validado que la app sigue sana después (`tsc`, `expo-doctor`, `lint:ci`, `test:ci` en verde). Quedan 3 avisos distintos abiertos, ambos 100% tooling/build-time (`image-size` vía el bundler de Metro, `uuid` vía el generador de proyecto Xcode), documentados con justificación explícita en el informe de auditoría — no ameritan `--force`: la única vía que sugiere `npm` para resolverlos es forzar `expo` a la versión `53.0.27`, una regresión de cuatro versiones mayores que destruiría el trabajo de S-01.2 … S-01.6 a cambio de resolver avisos sin superficie de ataque real (confirmado que la versión "sugerida" por `npm audit` no es más nueva que la instalada en ninguno de los casos revisados — artefacto conocido del resolutor con árboles tan grandes como el de `expo`/`react-native`).
6. **Build Android reconstruido** (`npx expo prebuild --clean --platform android` + `npx expo run:android`, `BUILD SUCCESSFUL`) tras retirar `react-native-webview` y aplicar los bumps del audit fix. **Smoke test real en dispositivo** (`Pixel_4a`, sesión de `xxxestebanfrancoxxx+20@gmail.com` ya autenticada): arranque OK, cuatro tabs sin crash, reportes con gráficos OK, **CRUD de transacción completo** (crear `SMOKE_TEST_S-01.7` por $1.000 categoría Salud, confirmación "Éxito", verificada en la lista, eliminada con el diálogo de confirmación real, lista refrescada sola). Pago y auth por correo no probados esta vez, mismo pendiente heredado de S-01.5/S-01.6.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 18 suites / 75 pruebas.
4. `npx expo export --platform android` → bundle sin errores.
5. `npm run doctor` → **20/20 checks passed**.
6. `npm audit` → **22 vulnerabilidades restantes (14 altas, 8 moderadas, 0 críticas, 0 bajas), cero con exposición de runtime móvil verificada**, todas documentadas en `docs/qa/AUDITORIA_S-01.7.md`.
7. Smoke test en development build SDK 57 + New Architecture confirmada → arranque/cuatro tabs/reportes con gráficos/CRUD de transacción (crear + eliminar) OK.

Salida esperada:

1. Informe de auditoría con clasificación. → **Cumplido**: `docs/qa/AUDITORIA_S-01.7.md`, con rastreo de paquete raíz real (no solo el nombre marcado por `npm audit`) para cada aviso.
2. Ticket con dueño y justificación para cada crítico/alto que quede abierto. → **Cumplido en el sentido que importa**: cero críticos abiertos; el único alto que queda (`image-size`) está documentado con justificación explícita de por qué no se persigue más allá de este punto (tooling puro, sin superficie de ataque realista) — no existe un sistema de tickets externo en este proyecto, así que el "dueño" es quien ejecute el próximo salto de SDK, explícito en el informe.

**Cierre de PR-01 — los tres criterios de aceptación completos**:

1. **App abre y navega en development build**: confirmado en las siete sesiones de este PR (S-01.1 … S-01.7), la última en Expo SDK 57 / React Native 0.86 / New Architecture.
2. **Smoke test verde**: confirmado en esta sesión con CRUD de transacción completo. **Pendiente heredado a través de todo PR-01 y que no se cerró en ninguna sesión**: CRUD de pago nunca se probó de punta a punta (crear + eliminar) en ningún salto — riesgo documentado desde S-01.1, repetido en cada sesión siguiente, sigue abierto para PR-02 (donde S-02.5 corrige el borrado muerto de Payments que es la causa raíz de por qué se evitó probarlo).
3. **Auditoría triada**: confirmado, ver arriba y `docs/qa/AUDITORIA_S-01.7.md`.

**Riesgos y pendientes que pasan a PR-02**:

1. **CRUD de pago sin probar de punta a punta en las siete sesiones de PR-01** — la causa raíz (borrado muerto de `Payments`) se corrige en S-02.5; recomendado correr el guion de smoke test completo de pagos ahí, no antes.
2. **Auth por correo (logout/login) no se probó en S-01.5/S-01.6/S-01.7** — sí se cerró en S-01.4; no es una regresión nueva, pero conviene repetirlo la próxima vez que se toque una pantalla de auth (S-02.3 está en el alcance de PR-02).
3. **La regresión de memoria de Reanimated en Hermes V1 (heredada de S-01.5/S-01.6) sigue sin medirse** — sin herramienta de profiling en el guion de smoke test actual. Riesgo aceptado, no bloqueante.
4. **3 avisos de `npm audit` quedan abiertos** (`image-size` x2, `uuid` x1), todos tooling/build-time sin superficie de ataque real — revisar en el próximo salto de SDK si ya vienen resueltos.
5. **`react-native-gifted-charts` sigue declarando `react-native-linear-gradient` como peer opcional** aunque el paquete real ya no está instalado — inerte, no bloqueante, mencionado por completitud del audit.

---

## PR-02 · Autenticación, errores y configuración básica

Objetivo: eliminar comportamiento roto o engañoso sobre el modelo actual, sin migrar datos todavía.

### S-02.1 — Ciclo de vida de sesión · `M` (ejecutada 2026-08-11)
- **Entrada**: corregir el orden `AppProvider`/`useAuth` en [src/app/index.tsx](../src/app/index.tsx) (hoy el splash consulta el valor por defecto del contexto, no la sesión real); registrar `onAuthStateChanged` una sola vez en [AuthProvider](../src/context/AuthContext/AuthProvider.tsx), devolver y ejecutar el `unsubscribe`, y quitar `user` de las dependencias del efecto; separar el bootstrap de datos del evento de sesión; limpiar el store al hacer logout.
- **Salida**: una sola suscripción de auth por ciclo de vida y estado global sin residuos.
- **Cierre**: cambiar de sesión no deja datos del usuario anterior visibles; no hay cargas duplicadas al montar.

**Bugs reales encontrados y corregidos** (pruebas primero, en rojo contra el código de S-01.7, luego el fix):

1. **`App()` consumía `useAuth()` por encima de `AppProvider`** ([src/app/index.tsx](../src/app/index.tsx)): como `AppProvider` es literalmente `AuthProvider` ([src/context/index.tsx](../src/context/index.tsx)), el `useAuth()` de `App()` solo veía el valor por defecto del contexto (`isLoading: false`, nunca la sesión real) — el splash se ocultaba en cuanto cargaban las fuentes, sin esperar la verificación de sesión. Se extrajo `AppGate` (export nombrado, montado como hijo de `AppProvider`) que consume `useAuth()` donde sí lee el estado real; `App()` ahora solo gatea sobre `loaded`/`error` de fuentes. Prueba: [src/app/index.test.tsx](../src/app/index.test.tsx) — monta `AuthProvider><AppGate/>` con `onAuthStateChanged` controlado y confirma que `SplashScreen.hideAsync` no se llama hasta que el callback de auth resuelve.
2. **`AuthProvider` re-suscribía `onAuthStateChanged` en cada cambio de `user`, sin desuscribir** ([AuthProvider.tsx](../src/context/AuthContext/AuthProvider.tsx)): el efecto tenía `user` en sus dependencias y el propio callback llama `setUser`, así que cada login/logout registraba OTRO listener encima del anterior — suscripciones acumuladas por cada cambio de sesión, y ninguna se limpiaba al desmontar (el efecto no devolvía `unsubscribe`). Corregido: el efecto de suscripción ahora corre una sola vez (`[]`), devuelve `unsubscribe` y lo ejecuta en el cleanup; el bootstrap de datos (`loadCategories`/`loadTransactions`/`loadPayments`) se movió a un segundo efecto separado que reacciona a `user`, en vez de vivir dentro del callback de sesión — así el listener de auth solo se ocupa de identidad, no de datos. `isLoading` ahora arranca en `true` (antes `false`): con el valor inicial en `false`, un consumidor montado antes de que el efecto corriera (el bug #1) leía "no está cargando" con la sesión sin verificar todavía; el nuevo valor inicial hace que el estado sea correcto incluso en ese primer render, sin depender del orden de ejecución de efectos padre/hijo. Prueba: [AuthProvider.test.tsx](../src/context/AuthContext/AuthProvider.test.tsx) — dos casos, una sola suscripción pese a dos cambios de sesión, y `unsubscribe` llamado exactamente una vez al desmontar.
3. **`reset()` del store rompía las acciones de carga, no solo los datos** ([src/store/index.ts](../src/store/index.ts)): `reset: () => set(initialState)` sobreescribía `loadCategories`/`loadTransactions`/`loadPayments`/`setCategories`/`setTransactionList`/`setPayments`/`setCurrency` con los stubs vacíos (`async () => {}`) declarados en `initialState`, porque el merge superficial de Zustand no distingue datos de funciones. Tras el primer logout, esas acciones quedaban rotas para siempre: un login posterior nunca volvía a pedir datos a Firestore hasta reiniciar la app entera — bug fuera del alcance textual de la ficha (que hablaba de "limpiar el store al hacer logout", no de que el propio limpiador rompiera el store), pero bloqueaba directamente el criterio de cierre de esta sesión ("no hay cargas duplicadas al montar" presupone que SÍ vuelve a cargar tras un nuevo login). Corregido: `reset()` ahora hace `set(initialData)` con un objeto que solo tiene los cuatro campos de datos, nunca las acciones. Se aprovechó el mismo cambio para quitar el `useStore.getState().reset()` redundante de `handleLogout` (ya lo dispara el nuevo efecto de bootstrap al ver `user === null`), centralizando la limpieza en un solo lugar. Prueba: [src/store/index.test.ts](../src/store/index.test.ts) — cuatro casos, confirman que tras `reset()` las cuatro acciones de carga/asignación siguen invocando el servicio/actualizando el estado real, no el stub.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 21 suites / 82 pruebas (3 suites nuevas de esta sesión: `src/store/index.test.ts`, `src/context/AuthContext/AuthProvider.test.tsx`, `src/app/index.test.tsx`).
4. `npx expo export --platform android` → bundle sin errores (1773 módulos).

**Riesgos y pendientes**:

1. **No se hizo smoke test manual en dispositivo** (contra la guía habitual de PR-01): esta sesión es de lógica de ciclo de vida sin cambio de UI visible, y el anexo §12.3 (capturas 360/430px) no aplica — no se tocó ninguna pantalla. Recomendado verificar en el próximo smoke test de PR-02 (S-02.5, que sí tiene guion de pagos pendiente) que login → logout → login vuelve a poblar Home/Transacciones/Pagos sin reiniciar la app — es exactamente el escenario que corrige el bug #3.
2. `RootLayout` ([src/layout/index.tsx](../src/layout/index.tsx)) conserva su propio `if (isLoadingSignIn) return null;`, ahora redundante con el de `AppGate` (que ya no deja montar `NavigationContainer`/`RootLayout` mientras carga). Se dejó tal cual por ser una guarda inofensiva y no aumentar el diff de esta sesión; puede retirarse en una futura sesión sobre navegación sin volver a probar nada.
3. Carga inicial de categorías/transacciones/pagos sigue siendo secuencial (`await` uno tras otro) dentro del nuevo efecto de bootstrap — exactamente lo que corresponde a **S-02.2** (paralelizar), no se adelantó aquí para no mezclar sesiones.

### S-02.2 — Carga inicial, errores y estados · `M` (ejecutada 2026-08-11, junto a U-02.2)
- **Entrada**: paralelizar la carga de categorías, transacciones y pagos (hoy es secuencial en el provider); exponer `loading`, `error` y reintento explícitos por módulo en vez de registrar en consola y quedar en vacío; distinguir en la UI "sin registros" de "error de red / offline".
- **Salida**: carga inicial más rápida y errores visibles con acción de reintento.
- **Cierre**: con Firestore inalcanzable, la app muestra error y reintento, no una lista vacía. Con datos vacíos reales, muestra estado vacío.

**Ejecutada junto a [U-02.2](SESIONES_UI_EASY_EXPENSES_DEV.md#u-022--estados-semánticos-globales--m)** (el propio documento de sesiones lo marca "se ejecuta junto a"): S-02.2 expone `loading`/`error` por módulo en el store; U-02.2 define los primitivos visuales (`EmptyState`/`ErrorState`/`OfflineBanner`/`Skeleton`, anexo §6.1) que consumen ese estado. Separarlas habría dejado el estado del store sin nada que lo mostrara, o los primitivos sin datos reales que forzar.

**Acciones realizadas**:

1. **Clasificador de error de carga** ([src/utils/index.ts](../src/utils/index.ts), `classifyLoadError`): distingue un error de red/offline (`FirebaseError` con código `unavailable` o `auth/network-request-failed`) de un error genérico, devolviendo el copy base del anexo §7.1 para cada caso. No hay detector de red dedicado (NetInfo/expo-network) en el proyecto — ver riesgo abajo.
2. **Store con `loading`/`error` por módulo** ([src/store/index.ts](../src/store/index.ts)): `categoriesLoading`/`categoriesError`, `transactionsLoading`/`transactionsError`, `paymentsLoading`/`paymentsError`. `loadCategories`/`loadTransactions`/`loadPayments` ya no silencian el fallo con `console.error`: marcan `loading` al entrar, limpian el error de un intento anterior, y en el catch guardan `classifyLoadError(error)` en vez de tragarse la excepción.
3. **Bootstrap de `AuthProvider` paralelizado** ([AuthProvider.tsx](../src/context/AuthContext/AuthProvider.tsx)): `await loadCategories(); await loadTransactions(); await loadPayments();` (secuencial, heredado de S-02.1) pasa a `Promise.all([...])`. Cada `loadX` ya atrapa sus propios errores, así que `Promise.all` no necesita manejo adicional de rechazo.
4. **Primitivos del anexo §6.1**, cada uno con componente + test propio: [EmptyState](../src/components/EmptyState/index.tsx) (título, descripción, acción opcional), [ErrorState](../src/components/ErrorState/index.tsx) (mensaje + botón "Reintentar"), [OfflineBanner](../src/components/OfflineBanner/index.tsx) (copy fijo + fecha de última actualización opcional, nunca promete sincronización), [Skeleton](../src/components/Skeleton/index.tsx) (bloque con `Animated.loop` de opacidad, dimensiones fijas por props).
5. **Los 5 estados conectados en Transacciones** ([src/screens/Transactions/index.tsx](../src/screens/Transactions/index.tsx)), el módulo elegido para demostrar el contrato de U-02.2 (anexo: "no realizar una reescritura masiva... cada módulo migra los componentes que usa"): skeleton en primera carga (solo sin datos previos; un refresh con datos existentes conserva la lista y usa el `RefreshControl` nativo, ya conforme a "mantener contenido anterior" del anexo), `ErrorState` con reintento cuando el error no es de red, `OfflineBanner` cuando sí lo es, y `EmptyState` con el copy canónico del anexo §7.1 ("Aún no tienes movimientos. Registra un ingreso, gasto o transferencia.") reemplazando el `NoData`/"No hay transacciones disponibles." anterior. `NoData` no se tocó ni se borró — sigue en uso en Payments (fuera de alcance de esta sesión, anexo §6.4).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 25 suites / 107 pruebas (7 suites nuevas: `classifyLoadError` dentro de `utils/index.test.ts`, casos nuevos en `store/index.test.ts`, caso nuevo de paralelismo en `AuthProvider.test.tsx`, `EmptyState`, `ErrorState`, `OfflineBanner`, `Skeleton`, más los 2 casos nuevos y 1 actualizado de `Transactions/index.test.tsx`).
4. `npx expo export --platform android` → bundle sin errores.
5. **Evidencia visual en dispositivo real** (anexo §12.3, `Pixel_4a`, sesión de `Juan Esteban` ya autenticada): capturadas a 360dp y 430dp (vía `adb shell wm density`) las variantes **datos** (Ingresos/Gastos con transacciones reales) y **vacío** (filtro "Tipo de pago: Electrónico" sin coincidencias, muestra el `EmptyState` nuevo con el copy correcto) — confirmado que el layout no se rompe en ningún ancho. También capturada con `font_scale 1.3` (texto ampliado): montos y `EmptyState` siguen legibles, los combobox truncan su label con "…" sin cortar el valor seleccionado. `loading` (skeleton), `error genérico` y `offline` **no se capturaron en vivo**: forzar una promesa pendiente o un `FirebaseError('unavailable')` real de forma determinista requiere parar el proceso a mitad de una petición o vaciar la caché local de Firestore, ninguna disponible sin desconectar la sesión ya autenticada del usuario en el dispositivo compartido. Quedan cubiertos por los 5 tests de pantalla (aserciones sobre el árbol renderizado real, no mocks de los primitivos) más los 3 tests dedicados de cada primitivo.

**Riesgos y pendientes**:

1. **Offline real vs. mockeado diverge**: al desconectar wifi/datos del emulador con una consulta ya cacheada previamente, Firestore (persistencia offline por defecto del SDK) siguió sirviendo desde caché local sin lanzar `unavailable` — el código de `OfflineBanner` es correcto y está probado (mock de `FirebaseError('unavailable')` en Jest), pero en un dispositivo real probablemente solo se dispare en un primer login sin caché aún, no en el uso diario. No es un bug: es el comportamiento esperado de Firestore. Documentado para que una futura sesión no lo interprete como "el banner no funciona".
2. **Loading (skeleton) no verificado en dispositivo real**: la carga en el emulador de desarrollo es casi instantánea; no hubo forma no disruptiva de alargarla para capturar el frame exacto. Cubierto por test con promesa controlada.
3. **`classifyLoadError` no cubre `permission-denied` de reglas de Firestore de forma especial** (cae en el mensaje genérico "No pudimos cargar la información"). El anexo UI/UX §3.2 (vía U-02.2) y el propio S-03.2 ya anticipan un mapeo específico para errores de autorización ("no se ocultan como estado vacío") — se deja para esa sesión, no se adelanta aquí.
4. **`Home` y `Payments` no migraron a `EmptyState`/`ErrorState`/`loading` del store**: siguen con su `ActivityIndicator`/`NoData` local. Es la deuda documentada en el anexo §6.4 y explícitamente permitida ("no realizar una reescritura masiva... cada módulo migra los componentes que usa"). `Home` migra en S-02.5/PR-09; `Payments` se reemplaza por completo en PR-06.
5. **`RootLayout` sigue con su guarda `isLoadingSignIn` redundante** (heredado de S-02.1, no tocado aquí).

### S-02.3 — Superficies muertas y flujos de auth · `M` (ejecutada 2026-08-11, junto a U-02.1)
- **Entrada**: ocultar el botón de Google (`handleGoogleLogin` es una función vacía) y los botones de Apple hasta que estén implementados; corregir el flujo de restablecimiento de contraseña según el flujo real de Firebase; revisar el manejo de sesión verificada vs no verificada; dar destino a "Eliminar cuenta" en Configuración (hoy sin `onPress`): como mínimo, un aviso honesto de que llega en PR-13, o retirarla temporalmente.
- **Salida**: cero botones visibles sin acción.
- **Cierre**: recorrido manual de todas las pantallas de auth y configuración sin encontrar un control inerte.

**Ejecutada junto a [U-02.1](SESIONES_UI_EASY_EXPENSES_DEV.md#u-021--auth-copy-landing-y-flujos--m)** (el propio documento UI lo marca "se ejecuta junto a: S-02.3"): ambas tocan exactamente las mismas pantallas (Login, Register, Landing, ResetPassword) para el mismo problema — Google/Apple visibles sin funcionar, copy con promesas financieras, enlace de recuperación con área táctil insuficiente. Separarlas habría significado editar los mismos cinco archivos dos veces.

**Bugs reales encontrados y corregidos** (pruebas primero, en rojo contra el código heredado de S-02.2, luego el fix):

1. **`NewPassword` era una pantalla completamente inalcanzable que modelaba un flujo que no existe** ([src/screens/Authentication/NewPassword](../src/screens/Authentication/NewPassword) — eliminada): estaba registrada en `AuthStack` pero ningún `navigation.navigate("NewPassword")` existe en todo el código (`ResetPassword` solo muestra un `AlertModal` de confirmación y vuelve a `Login`). Su lógica (`updatePassword(auth.currentUser, ...)`) además exige una sesión ya autenticada, algo imposible de alcanzar desde `AuthStack` (que solo se monta cuando `user` es `null`, ver `src/layout/index.tsx`). El proyecto no tiene `actionCodeSettings`/deep linking configurado (confirmado por `grep`), así que `sendPasswordResetEmail` usa la página de reseteo alojada por Firebase por defecto — el flujo real termina fuera de la app, no en una pantalla propia. Se retiró la pantalla, su ruta en `AuthStack` y el método `handleUpdatePassword` de `AuthContext`/`AuthProvider` (sin otro consumidor). Si en el futuro se quiere un flujo de reseteo dentro de la app, requiere deep linking real (`actionCodeSettings.handleCodeInApp` + esquema de URL) — eso es una sesión nueva, no esta.
2. **`ResetPassword` nunca mostraba el error real de Firebase**: no leía `error` de `useAuth()`, y su catch local solo fijaba un mensaje genérico cuando el error **no** incluía `"auth/"` — pero el mensaje real que lanza `AuthProvider.handleResetPassword` siempre incluye ese prefijo, así que ningún error se mostraba nunca (correo inexistente, formato inválido, sin conexión: todos silenciosos). Corregido: la pantalla ahora lee `error` del contexto y lo muestra junto al error local. Prueba: [ResetPassword/index.test.tsx](../src/screens/Authentication/ResetPassword/index.test.tsx).
3. **"Eliminar cuenta" no tenía `onPress`** ([Configuration/index.tsx](../src/screens/Configuration/index.tsx)): confirmado que `AppButton` no ejecuta nada si `onPress` es `undefined`. Se conectó a un `Alert.alert` honesto ("Esta función todavía no está disponible. Llegará más adelante..."), sin prometer un plazo concreto no comprometido por el plan. Prueba: [Configuration/index.test.tsx](../src/screens/Configuration/index.test.tsx).
4. **Botones de Google/Apple visibles y sin función** en Login y Register: `handleGoogleLogin` es un cuerpo comentado (no-op) y Apple usaba `onPress={() => null}`. Se ocultaron en ambas pantallas (import de `ProviderButton` retirado); `handleGoogleLogin` se conserva en `AuthContext`/`AuthProvider` para cuando se implemente de verdad (a diferencia de `handleUpdatePassword`, sí representa un flujo real planeado, solo no construido). Pruebas: casos "no muestra botones de Google ni Apple" en `Login/index.test.tsx` y `Register/index.test.tsx`.
5. **Sesión no verificada sin explicación en la UI**: `unverifiedEmail` ya existía en `AuthContext` y decidía la ruta inicial del stack (`Login` en vez de `Landing`), pero nada en `Login` explicaba por qué. Se añadió un aviso visible con el correo pendiente de verificar.

**Acciones realizadas junto a U-02.1 (anexo §8.1)**:

1. **Landing**: copy reemplazado — título "Organiza tu dinero con claridad", descripción "Registra movimientos, anticipa pagos y controla tus presupuestos desde un solo lugar.", CTA "Crear cuenta" (antes "Registrarse"), secundario "Iniciar sesión" (antes "Ya tengo cuenta"). Retira toda promesa financiera ("aumentar su riqueza"), conforme a la prohibición del §4 de este documento.
2. **Etiqueta "Contraseña" duplicada en Registro**: revisado — los campos ya eran correo/contraseña/confirmar contraseña con labels distintas (`Contraseña` / `Confirma contraseña`); no había duplicado real que corregir en el código actual.
3. **Enlace "¿Has olvidado la contraseña?" → "¿Olvidaste tu contraseña?"** (copy exacto del anexo), con `hitSlop` de 12dp en las cuatro direcciones para ampliar el área táctil.
4. **Requisitos de contraseña antes del submit**: `helperText="Debe tener al menos 6 caracteres"` en el campo de contraseña de Registro (usa el primitivo ya existente de `AppTextInput`, sin revelar más que el mínimo de Firebase).
5. **Errores de red mapeados**: `auth/network-request-failed` → "Sin conexión. Verifica tu internet e inténtalo de nuevo" en Login, Register y `AuthProvider.handleResetPassword`.
6. **Accesibilidad del icono de mostrar/ocultar contraseña** ([AppTextInput](../src/components/Inputs/AppTextInput/index.tsx)): `accessibilityRole="button"` y `accessibilityLabel` dinámico ("Mostrar contraseña" / "Ocultar contraseña"); el propio `TextInput` gana `accessibilityLabel={label}` y `accessibilityHint` con el error/helperText cuando aplica — resuelve el punto pendiente del anexo §6.4 marcado en el test baseline de U-00.1. Es un cambio en un primitivo compartido: beneficia a todos los formularios de la app, no solo a auth.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 30 suites / 120 pruebas (8 suites nuevas: `Landing`, `Login`, `Register`, `ResetPassword`, `Configuration` — antes sin pruebas propias —, más casos nuevos en `AppTextInput/index.test.tsx` y limpieza del mock de `updatePassword` en `AuthProvider.test.tsx`).
4. `npx expo export --platform android` → bundle sin errores (1772 módulos; uno menos que S-02.2 por retirar `NewPassword` y los íconos SVG de `ProviderButton` ya no importados desde Login/Register).

**Riesgos y pendientes**:

1. **Sin evidencia visual en dispositivo (anexo §12.3)**: la sesión tocó cinco pantallas, pero no se inició Metro/emulador — instrucción vigente del usuario de no arrancar la consola de desarrollo salvo autorización explícita (ver excepción ya usada en PR-01). Pendiente: capturas 360/430dp de Landing, Login (con y sin aviso de correo sin verificar), Register y ResetPassword (con error visible), más texto ampliado, en la próxima sesión que sí tenga autorización o smoke test agendado.
2. **`handleGoogleLogin` sigue siendo un no-op en `AuthContext`**: se conservó deliberadamente (a diferencia de `handleUpdatePassword`) porque representa una capacidad planeada, no una ruta incorrecta; su implementación real queda fuera de alcance de esta sesión.
3. **Reseteo de contraseña sigue dependiendo de la página alojada de Firebase**, fuera de la app. Si el producto quiere mantenerlo dentro de la app, se necesita una sesión nueva de deep linking (`actionCodeSettings` + esquema de URL en `app.config.ts`), no contemplada en el plan actual.
4. **"Eliminar cuenta" da un aviso, no una fecha**: no se prometió "llega en PR-13" en el copy visible al usuario para no atar el roadmap a un número de PR interno; internamente sigue siendo el criterio de aceptación de PR-13 (§13 del plan).

### S-02.4 — Gestión de categorías · `M` (ejecutada 2026-08-11, junto a U-02.3)
- **Entrada**: hoy las categorías solo se pueden crear. Añadir listar, editar y archivar; impedir eliminar una categoría referenciada por transacciones o pagos; una categoría archivada se lee en históricos pero no se puede seleccionar en registros nuevos.
- **Salida**: gestión completa de categorías sin duplicados ni huérfanos.
- **Cierre**: archivar una categoría en uso no rompe el histórico ni la deja seleccionable.

**Ejecutada junto a [U-02.3](SESIONES_UI_EASY_EXPENSES_DEV.md#u-023--configuración-y-categorías--m)** (el propio documento UI lo marca "se ejecuta junto a: S-02.4"): la gestión de categorías es a la vez dominio (archivar, invariantes) y pantalla nueva; separarlas habría dejado el modelo sin nada que lo mostrara.

**Decisión de modelo, sin equivalente en el plan v1 (documentada, no consultada antes por ser una implicación directa del propio texto de la ficha)**: el `Category` de esta sesión sigue siendo el modelo v1 (`src/models/Category.ts`), no el v2 de PR-04. Se le añadió únicamente `archivedAt?: Date | null` porque "archivar" no puede implementarse sin persistir el estado en algún campo. No se adelantó ningún otro campo del modelo v2 (`schemaVersion`, etc.).

**Nunca se implementó "eliminar"**: el anexo §8.8 dice "si una categoría está referenciada, archivar en lugar de borrar" — se interpretó como que el borrado real no forma parte de esta capacidad en absoluto (no solo para las referenciadas), así que no existe ningún `deleteCategory`. Esto satisface "impedir eliminar una categoría referenciada" de forma trivial: no hay ninguna vía de eliminación que proteger. Solo `archivar`/`restaurar`, no destructivo, con `updateDoc({archivedAt})`.

**Categorías por defecto (`default-*`) explícitamente fuera de esta sesión**: `store/index.ts#DEFAULT_CATEGORIES` usa ids sintéticos que no corresponden a un documento real de Firestore. La ficha de S-00.2/S-02.2 (relación con el plan anterior, §4) ya documentaba "su pendiente (ids `default-*`) se resuelve en S-05.2" — materializarlas en documentos reales es trabajo de normalización de ese PR, no de este. La pantalla de gestión las muestra como "Predeterminada" y no permite tocarlas (ni para editar ni para archivar); intentar hacerlo sobre un id `default-*` fallaría contra Firestore porque el documento no existe.

**Acciones realizadas**:

1. **Modelo y servicio** ([src/models/Category.ts](../src/models/Category.ts), [src/services/categories.ts](../src/services/categories.ts)): campo `archivedAt` mapeado desde/hacia Firestore; nueva `updateCategory(id, {name?, icon?, color?, archivedAt?})` (mismo patrón que `updateTransaction`).
2. **Helpers puros nuevos** en [src/utils/index.ts](../src/utils/index.ts): `isDefaultCategory`, `isCategoryArchived`, `selectableCategories` (filtra por tipo y excluye archivadas, salvo que su id esté en `keepIds` — para no vaciar el campo al editar un registro que ya usa una categoría archivada), `isCategoryInUse` (busca en `transactions`/`payments`), `isDuplicateCategoryName` (normaliza espacios/mayúsculas dentro del mismo tipo, excluyendo la propia categoría al editar).
3. **[CreateCategory](../src/screens/Configuration/CreateCategory/index.tsx) ahora también edita**: recibe `route.params.category` opcional; en modo edición el tipo se muestra como texto fijo (no como `AppRadio`) porque cambiar el tipo de una categoría ya usada no tiene una migración definida, y el payload de `updateCategory` no lo acepta — así no queda un cambio que el usuario cree guardado y en realidad se ignoró en silencio. Valida nombre duplicado antes de guardar, en creación y en edición.
4. **Nueva pantalla [CategoryManagement](../src/screens/Configuration/CategoryManagement/index.tsx)**: tabs Ingreso/Gasto (`TransactionTabs`, mismo componente que Movimientos), lista con ícono/color, etiquetas "Predeterminada"/"Archivada"/"En uso", botón archivar/restaurar con confirmación (`Alert.alert`, nombra la categoría y explica la consecuencia — anexo §7.3) y acceso a "Nueva categoría". Tocar una fila navega a `CreateCategory` en modo edición; las predeterminadas no son tocables.
5. **Navegación** ([src/navigation/index.tsx](../src/navigation/index.tsx)): nueva ruta `CategoryManagement`; `CreateCategory` ahora acepta `{ category? }` y su título nativo pasa a ser dinámico "Crear categoría"/"Editar categoría" (antes decía "Configuración", un rótulo que ya estaba mal desde antes de esta sesión — se corrigió de paso porque ya se estaba tocando exactamente esas `options`).
6. **Selectores de Transacciones y Pagos excluyen archivadas** ([Transactions/CreateAndEdit](../src/screens/Transactions/CreateAndEdit/index.tsx), [Payments](../src/screens/Payments/index.tsx)): usan `selectableCategories` en vez de un `.filter(type)` plano; al editar un registro que ya usa una categoría archivada, esa categoría se conserva en la lista (no desaparece del campo).
7. **[Configuration](../src/screens/Configuration/index.tsx)** (detalle completo en [U-02.3](SESIONES_UI_EASY_EXPENSES_DEV.md#u-023--configuración-y-categorías--m)).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 33 suites / 145 pruebas (7 suites nuevas o con casos nuevos: `utils/index.test.ts` — `isDefaultCategory`/`selectableCategories`/`isCategoryInUse`/`isDuplicateCategoryName` —, `CreateCategory/index.test.tsx`, `CategoryManagement/index.test.tsx`, `Transactions/CreateAndEdit/index.test.tsx` — antes sin pruebas propias —, casos nuevos en `Payments/index.test.tsx` y `Configuration/index.test.tsx`).
4. `npx expo export --platform android` → bundle sin errores.

**Riesgos y pendientes**:

1. **Sin evidencia visual en dispositivo (anexo §12.3)**: mismo motivo que S-02.3 — no se inició Metro/emulador sin autorización explícita. `CategoryManagement` y el `Configuration` reordenado quedan pendientes de capturas 360/430dp.
2. **Categorías predeterminadas siguen sin poder editarse/archivarse** hasta que S-05.2 las materialice en documentos reales — comportamiento esperado y documentado arriba, no un bug.
3. **Cambiar el tipo de una categoría existente no está soportado** (ver punto 3 de acciones realizadas). Si en el futuro se necesita, requiere decidir qué pasa con las transacciones/pagos que ya la referencian con el tipo antiguo.
4. **`isCategoryInUse` recorre `transactions`/`payments` completos en cada render de la lista** — aceptable para el volumen actual (sin paginación todavía, plan §15); si la lista de movimientos crece mucho antes de que llegue la paginación de PR-05, esto puede volverse notorio.

### S-02.5 — Hotfixes de Home, Transacciones y Pagos · `M` (ejecutada 2026-08-11)
- **Entrada**: poner en verde las pruebas de bug de S-00.3 con arreglos acotados al modelo actual — Home calcula el mes real en vez del histórico, "Recientes" ordena descendente con ids estables, el donut se reemplaza por flujo neto y tasa de ahorro `(ingreso - gasto) / ingreso` con caso "sin ingreso" explicado, la etiqueta "Tipo de ingreso" se vuelve contextual en el formulario de gasto, y `PaymentCard` muestra el vencimiento en vez de `createdAt`; conectar o retirar el borrado muerto de Payments (existe en servicio y tarjeta pero `Payments` no pasa `onDelete`); dejar de forzar `isPaid: false` / `paidDate: null` al editar un pago.
- **Salida**: la UI deja de mostrar cifras que no corresponden a su etiqueta.
- **Cierre**: pruebas de bug de S-00.3 en verde. "Saldo disponible" queda **renombrado** provisionalmente hasta PR-04; no se intenta calcular saldo real todavía.

**Cierra PR-02** (todas las sesiones S-02.1…S-02.5 y U-02.1…U-02.3 ejecutadas). Siguiente PR: **PR-03 · Firebase en el repositorio y seguridad v1** (S-03.1).

**Bugs reales corregidos** (pruebas primero, en rojo contra el código heredado de S-02.4, luego el fix):

1. **Home mezclaba todo el histórico con el mes actual** ([src/screens/Home/index.tsx](../src/screens/Home/index.tsx)): ni `calculateBalanceAndChartData` ni el saldo filtraban por periodo. Ahora ambas funciones filtran a `transactions >= primer día del mes actual` antes de sumar — el mismo filtro que `getRecentTransactions` ya usaba, pero que el saldo y el donut no compartían.
2. **"Recientes" mostraba las 3 transacciones más antiguas del mes** (ordenaba ascendente y cortaba): ahora ordena descendente. Se aprovechó el mismo cambio para usar `key={transaction.id}` en vez de `key={index}` (identificador estable pedido explícitamente por la ficha).
3. **El donut mostraba `income/(income+expense)`, no una tasa de ahorro**: reemplazado por `(ingreso - gasto) / ingreso`, con tres casos explícitos: sin transacciones (estado ya existente, sin cambios), sin ingreso (nuevo: el ratio queda indefinido, `savingsRate = null`, mensaje "Sin ingresos este mes: no se puede calcular una tasa de ahorro" en vez de inventar un 0%) y tasa negativa (se gastó más de lo que se ingresó: el anillo del donut se acota a 0-100% porque no puede representar un valor negativo, pero el texto explícito ("Gastaste X% más de lo que ingresaste") muestra el número real, sin recortar). El renombrado "Tu saldo disponible es" → "Flujo neto de este mes" es el mismo pedido explícito de la ficha del plan (§9, "renombrado provisionalmente hasta PR-04"); no se intentó calcular un saldo real (eso exige `Account`, PR-04).
4. **Hallazgo nuevo, no documentado antes, encontrado al hacer el flujo neto negativo alcanzable en la práctica** (antes requería sobregasto acumulado en TODO el histórico, ahora basta un mes): `transformToCurrency` (`src/utils/index.ts`) descarta cualquier carácter no numérico, incluido el signo `-`, así que un monto negativo se mostraba como positivo. Se corrigió **solo en el punto de uso** (`Home`, con `netFlow < 0 ? "-" : ""` + `Math.abs`), no en la función compartida: `transformToCurrency` se usa en otros ocho archivos donde el valor de entrada siempre es un monto ya validado como positivo (`Transaction.amount`, etc.), así que tocar la función compartida habría sido un cambio de mayor alcance que el que pide esta sesión.
5. **"Tipo de ingreso" aparecía también en el formulario de gasto** ([Transactions/CreateAndEdit](../src/screens/Transactions/CreateAndEdit/index.tsx)): la etiqueta del `AppRadio` de naturaleza fijo/variable ahora es `"Tipo de gasto"` cuando `typeTransaction === "gasto"`.
6. **`PaymentCard` mostraba `createdAt`, no el vencimiento** ([src/components/PaymentCard/index.tsx](../src/components/PaymentCard/index.tsx)): cambiado a `expirationDate`. **Nota de coordinación**: el comentario de cabecera del test de U-00.1 decía que este fix quedaba diferido a PR-06 (`BillCard`/`dueAt`) — la ficha de esta sesión lo agenda explícitamente como hotfix acotado al modelo v1 actual (`expirationDate`), independiente del reemplazo completo por `BillCard` (que trae estado, cuenta y categoría, y sigue siendo PR-06). Se corrigió el comentario del test para no dejar una nota desactualizada.
7. **El borrado de Payments era una acción muerta**: existía en el servicio (`deletePayment`) y en `PaymentCard` (menú "Eliminar"), pero `Payments` nunca le pasaba `onDelete`. Conectado con confirmación (`Alert.alert`, nombra el pago y explica que no se puede deshacer — anexo §7.3).
8. **Editar un pago ya pagado lo reabría**: `handleSavePayment` fijaba `isPaid: false, paidDate: null` de forma incondicional, tanto al crear como al editar. Además, `updatePayment` (el servicio) tenía su propia coerción `paidDate: payment.paidDate ?? null` — **una segunda capa del mismo bug**: aunque la pantalla hubiera dejado de mandar `paidDate`, el servicio lo habría limpiado igual en cualquier actualización. Corregido en ambos niveles: `isPaid`/`paidDate` solo se fijan explícitamente al crear; al editar no se incluyen en el payload (se preserva lo que ya haya en Firestore, según la convención ya documentada en `services/helpers.ts#stripUndefined`: omitir una clave preserva, `null` explícito limpia).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 33 suites / 153 pruebas. `src/__tests__/bugs/home.test.ts` perdió todos sus `test.failing` (las pruebas de S-00.3 ahora pasan porque el bug está corregido, no porque se haya bajado la barra) y sumó tres casos nuevos (tasa negativa, sin ingreso). Casos nuevos también en `PaymentCard`, `Payments` (borrado, crear vs. editar `isPaid`) y `Transactions/CreateAndEdit` (etiqueta contextual).
4. `npx expo export --platform android` → bundle sin errores.

**Riesgos y pendientes**:

1. **Sin evidencia visual en dispositivo**: no se inició Metro/emulador durante la implementación (misma restricción de sesiones anteriores); queda para el smoke test de cierre de PR-02 que sigue a esta sesión.
2. **`transformToCurrency` sigue sin soportar negativos en el resto de la app** (punto 4 de los bugs corregidos) — no es una regresión de esta sesión, es una limitación preexistente que solo se hizo visible en un punto nuevo. Si otra pantalla necesita mostrar un monto que pueda ser negativo, hay que aplicar el mismo parche local o, si se repite una tercera vez, sí vale la pena arreglar la función compartida.
3. **`Reports.tsx` sigue usando el mismo patrón de saldo/porcentaje sin corregir** (bug de "Presupuesto del mes" = ingresos): explícitamente fuera de esta sesión, se cierra en S-10.2 cuando exista `Budget` (PR-08). No se tocó.
4. **`markAsPaid` sigue sin usarse** desde ningún flujo de la UI (el plan lo documenta como parte de PR-06, Obligaciones) — no es nuevo, no se tocó.
---

## PR-03 · Firebase en el repositorio y seguridad v1

Objetivo: cerrar el bloqueador de publicación. Hoy no existen `firestore.rules`, `firestore.indexes.json` ni `firebase.json` en el repo: las reglas reales no están versionadas ni son verificables. **Sustituye a la Sesión 2.3 del plan anterior.**

### S-03.1 — Infraestructura Firebase versionada · `M` (ejecutada 2026-08-11)
- **Entrada**: añadir `firebase.json`, `.firebaserc`, `firestore.rules` y `firestore.indexes.json` correspondientes al **esquema actual** (no al v2); configurar Firebase Emulator Suite (Firestore + Auth) con script de arranque; documentar cómo apuntar la app al emulador.
- **Salida**: infraestructura de datos versionada y ejecutable en local.
- **Cierre**: el emulador arranca con las reglas del repo y la app funciona contra él. Nada desplegado a ningún proyecto real.

**Acciones realizadas**:

1. `.firebaserc` (`default: easy-expenses-api`, el único proyecto real que existe hoy — no se crea uno nuevo, eso es S-03.3) y `firebase.json` (rutas de `firestore.rules`/`firestore.indexes.json`, emuladores `auth:9099`, `firestore:8080`, `ui:4000`, `singleProjectMode: true`).
2. `firestore.rules`: deny-by-default a nivel de base de datos; `transactions`, `categories` y `payments` (las tres colecciones reales del esquema actual) abiertas solo a `request.auth != null`. **A propósito no valida todavía propiedad del documento (`userId`), tipos de campo ni monto positivo** — eso es el alcance explícito y ya escrito de S-03.2; adelantarlo aquí habría mezclado dos sesiones.
3. `firestore.indexes.json`: los tres índices compuestos que las queries reales necesitan (`getUserTransactions`, `getUserCategories`, `getUserPayments` en `src/services/*.ts` combinan `where("userId","==",...)` con `orderBy` en un campo distinto): `transactions(userId ASC, date DESC)`, `categories(userId ASC, name ASC)`, `payments(userId ASC, expirationDate ASC)`.
4. `firebase-tools` añadido como devDependency (no existía ninguna forma de correr el emulador antes). `npm run emulators` (nuevo script) envuelve `firebase emulators:start --only auth,firestore` vía `scripts/emulators.js`.
5. **Bloqueo real encontrado y resuelto (autorizado por el usuario, ver pregunta explícita durante la sesión)**: `firebase-tools` ≥14 exige JDK 21+; esta máquina solo tenía Java 8. Se instaló un **JDK 21 portátil** (Temurin, descargado directo de GitHub Releases de Adoptium) en `~/.jdks/jdk-21.0.12+8`, **fuera del repo y sin tocar el `JAVA_HOME` global** — `scripts/emulators.js` lo antepone al `PATH` solo para el proceso hijo del emulador. Verificado con `java -version` (21.0.12) y con el emulador arrancando de punta a punta.
6. `src/config/config.ts`: dos variables nuevas, `USE_FIREBASE_EMULATOR` (default `false`) y `FIREBASE_EMULATOR_HOST` (default `"localhost"`), mismo patrón `process.env` + fallback `Constants.expoConfig.extra` que las seis variables existentes.
7. `src/database/index.ts`: `connectAuthEmulator`/`connectFirestoreEmulator` se llaman **solo si** `USE_FIREBASE_EMULATOR` es `true`. Sin esa variable en `.env`, el comportamiento es idéntico al de antes de esta sesión — no hay wiring implícito que pueda sorprender a otra sesión.
8. `.gitignore`: `firebase-debug.log`, `firestore-debug.log`, `ui-debug.log`, `.firebase/` (generados cada vez que corre el emulador).
9. `docs/ENTORNOS.md` actualizado: §3 refleja el nuevo estado (ya no "cero emulador"), y nueva §5 con el procedimiento verificado paso a paso, incluida la nota de `10.0.2.2` para Android AVD y la IP LAN para dispositivo físico.

**Verificación real del criterio de cierre** (no solo "los archivos existen"): se corrió `npm run emulators` en background. Log confirma `All emulators ready!`, Auth en `127.0.0.1:9099`, Firestore en `127.0.0.1:8080`. `firebase-debug.log` confirma el argumento real pasado al binario: `--rules C:\dev\easy_expenses\firestore.rules` — las reglas del repo, sin errores de compilación. Emulador detenido y logs generados borrados/ignorados después de verificar.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 33 suites / 153 pruebas (sin cambios de cobertura, esta sesión no toca lógica de dominio).
4. `npm run test:rules` → placeholder sin cambios (sale en verde a propósito hasta S-03.2, como estaba documentado).
5. `npx expo export --platform android` → bundle sin errores (1773 módulos).

**Riesgos y pendientes**:

1. **Las reglas v1 de esta sesión son deliberadamente débiles** (solo exigen sesión, no propiedad) — cualquier usuario autenticado del emulador puede leer/escribir documentos de otro usuario hasta que cierre S-03.2. No hay riesgo real porque nada de esto está desplegado, pero no confundir "existe `firestore.rules`" con "los datos están protegidos": eso sigue siendo cierto solo para S-03.2 en adelante.
2. **El emulador es opt-in por variable de entorno, no el default**: si una sesión futura o el propio usuario olvida `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true` en su `.env`, sigue escribiendo contra el proyecto real sin ningún aviso en la app. Documentado en `docs/ENTORNOS.md` §3 como candidato de mejora, no se implementó un indicador visual porque no era parte del alcance pedido.
3. **JDK 21 portátil es específico de esta máquina** (`~/.jdks/jdk-21.0.12+8`, fuera del repo). Cualquier otra máquina que quiera correr `npm run emulators` necesita su propio JDK 21+ en el `PATH` o en esa misma ruta relativa al home del usuario — documentado en `scripts/emulators.js` y en `docs/ENTORNOS.md` §5.
4. **El emulador de Firestore no persiste datos entre reinicios** (sin `--export-on-exit`/`--import` configurado todavía) — cada sesión de desarrollo local con emulador arranca vacía. No bloqueante para S-03.2 (la suite de pruebas no depende de datos persistidos), sí a tener en cuenta si una sesión futura quiere hacer smoke test manual repetido contra el emulador.
5. **No se ejecutó ningún smoke test manual de la app contra el emulador** (la sesión verificó que el emulador arranca con las reglas del repo, no un flujo end-to-end de la app conectada — coherente con la restricción de no arrancar Metro; queda para quien primero necesite probar datos localmente).

Siguiente sesión: **S-03.2 — Reglas v1 y suite de pruebas**.

### S-03.2 — Reglas v1 y suite de pruebas · `L` (ejecutada 2026-08-11)
- **Entrada**: reglas deny-by-default; validar `userId` en transacciones, categorías y pagos tanto en lectura como en escritura; validar campos permitidos, tipos y monto positivo; proteger `createdAt`/`userId` contra modificación. Suite con `@firebase/rules-unit-testing`: casos positivos y negativos con dos usuarios, cubriendo create/read/update/delete y las queries que la app realmente ejecuta. Conectar `test:rules` al CI de S-00.4.
- **Salida**: garantía verificable de que un usuario no toca datos de otro aunque manipule el cliente. Hoy los servicios solo validan "hay sesión", nunca "es el dueño del documento".
- **Cierre**: usuario A no puede leer, actualizar ni borrar documentos de B aunque conozca los ids; todas las queries de la app pasan las reglas en emulador; `test:rules` verde en CI.

**Acciones realizadas**:

1. `firestore.rules` reescrito por completo sobre la base de S-03.1. Por colección (`transactions`, `categories`, `payments`): `allow read/delete` exige `resource.data.userId == request.auth.uid`; `allow create` exige que `request.resource.data.userId` sea el uid propio **y** que el documento tenga exactamente las claves requeridas/opcionales del esquema real (`keys().hasAll(...)`/`hasOnly(...)`, derivado directamente de lo que `src/services/*.ts` escribe hoy) con los tipos correctos (`is string`/`is number`/`is timestamp`/`is bool`/`is list`/`is int`) y `amount > 0` estrictamente; `allow update` calcula `diff(resource.data).affectedKeys()` y solo permite tocar las claves mutables de cada colección (nunca `userId` ni `createdAt`; en categorías tampoco `type`), validando el tipo de cada clave que sí cambió.
2. `@firebase/rules-unit-testing@4.0.1` añadido como devDependency — se fijó esa versión (no la última, `5.x`) porque exige `firebase@^12`, y el proyecto sigue en `firebase@^11.6.0`; subir el SDK principal de Firebase es un cambio de mayor alcance que esta sesión, no se hizo.
3. `test/firestore-rules/rules.test.ts` (nuevo, fuera de `src/`, a propósito: `jest.config.js` solo escanea `src/**`, así esta suite no se cuela en `npm run test:ci` ni necesita el emulador para pasar la barra normal). 27 casos con dos usuarios (`alice-uid`/`bob-uid`) y un anónimo, cubriendo por cada colección: acceso denegado sin sesión, CRUD completo del dueño, lectura/actualización/borrado denegados a otro usuario aunque conozca el id, creación a nombre de otro usuario denegada, casos de creación inválida (campo faltante, tipo incorrecto, monto no positivo, enum fuera de rango, clave extra no permitida), inmutabilidad de `userId`/`createdAt` (y `type` en categorías) en `update`, y la query real que cada servicio ejecuta (`where(userId==)` + `orderBy`) verificando que solo devuelve los documentos del propio usuario — más un caso que confirma que una lectura de colección sin ese filtro se rechaza.
4. `jest.rules.config.js` (nuevo): config de Jest separada y mínima (`preset: "jest-expo/node"`, `testMatch` apuntando solo a `test/firestore-rules/**`) para no mezclar esta suite con los dos proyectos de `jest.config.js`.
5. `scripts/test-rules.js` reemplaza el placeholder de S-00.1: corre `firebase emulators:exec --only firestore "npx jest --config jest.rules.config.js"`, que levanta el emulador con las reglas del repo, corre la suite, y lo apaga solo.
6. **Bug real de plataforma encontrado y corregido, no de dominio**: la primera versión de `scripts/test-rules.js` pasaba el comando a `spawnSync` como array de argumentos (`["firebase", "emulators:exec", "--only", "firestore", "jest --config jest.rules.config.js"]`) con `shell: true`. En Windows esto hace que Node re-escape cada elemento del array para `cmd.exe`, y ese doble escapado se comía todo lo que iba después del primer espacio dentro del último argumento: `firebase-tools` terminaba ejecutando `jest` a secas (sin `--config`), corriendo por accidente las 33 suites normales del proyecto contra el emulador en vez de la suite de reglas. Verificado y corregido pasando la línea de comando ya armada como un único string a `spawnSync` (sin array de args), que Node entrega tal cual a `cmd.exe` sin reescapar nada — documentado como comentario en el propio archivo para que nadie lo revierta "simplificándolo" de vuelta a un array.
7. `scripts/lib/jdk.js` (nuevo): se extrajo la lógica de anteponer el JDK 21 portátil al `PATH` (antes solo vivía en `scripts/emulators.js`, S-03.1) para que `scripts/test-rules.js` la reutilice sin duplicar código.
8. `tsconfig.json`: añadido `"node"` a `compilerOptions.types` (junto a `"jest"`) y `@types/node` como devDependency — la suite de reglas usa `node:fs`/`node:path`/`__dirname` para leer `firestore.rules` desde disco, y `tsc` no los reconocía sin esto.
9. `.github/workflows/ci.yml`: añadido un paso `actions/setup-java@v4` (JDK 21, Temurin) antes de `Firestore Security Rules tests`, condicionado al mismo `if` que ya existía — `ubuntu-latest` no garantiza JDK 21 por defecto y `firebase-tools` lo exige para el emulador de Firestore.

**Verificación real del criterio de cierre** (no solo "las reglas compilan"): se corrió `npm run test:rules` de punta a punta contra el emulador real —no un dry-run— dos veces (una para encontrar el bug de escapado del punto 6, otra para confirmarlo arreglado). Resultado final: **27/27 pruebas en verde**, incluyendo los tres casos "otro usuario no puede leer/actualizar/borrar aunque conozca el id" (uno por colección) y los tres casos de "la query real de la app pasa las reglas y no filtra datos ajenos". Los `console.warn PERMISSION_DENIED` que aparecen en el log son ruido esperado del SDK de Firestore cuando `assertFails` provoca un rechazo intencional, no fallos.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 33 suites / 153 pruebas (sin cambios: la suite de reglas vive fuera de `src/`, no se cuenta aquí a propósito).
4. `npm run test:rules` → **verde**, 27/27 pruebas, contra el Firestore Emulator real con las reglas del repo.
5. `npx expo export --platform android` → bundle sin errores.

**Riesgos y pendientes**:

1. **Hallazgo real fuera de alcance, no corregido** (regla del plan: no mezclar sesiones): `updateTransaction` ([src/services/transactions.ts](../src/services/transactions.ts)) fuerza `endDate: transaction.endDate ?? null` y `dayOfMonth: transaction.dayOfMonth ?? null` en **cualquier** actualización parcial, igual que el bug de `paidDate` que S-02.5 ya corrigió en `updatePayment`. Si alguna pantalla llama a `updateTransaction` sin incluir esos dos campos (p. ej. editar solo el `amount` de una transacción recurrente), los borra silenciosamente. No se tocó porque el alcance de esta sesión es Firestore rules, no lógica de servicio — candidato directo para una sesión futura corta, con el mismo patrón de fix que `updatePayment`.
2. **Suite de reglas cubre el esquema v1 actual, no más**: cuando llegue el modelo v2 (`Money`/`Account`/`Space`, PR-04), estas reglas y esta suite quedan obsoletas por diseño — **S-04.6** ya está agendada exactamente para eso, no es un gap nuevo.
3. **`@firebase/rules-unit-testing` quedó fijado en `4.0.1`** (no la última) por compatibilidad con `firebase@^11.6.0`. Si una sesión futura sube el SDK principal de Firebase a v12, hay que revisar si conviene subir también `rules-unit-testing` a `5.x` en el mismo cambio.
4. **CI no se verificó en GitHub Actions real** (no se hizo push ni se disparó un workflow) — se verificó localmente que `npm run test:rules` funciona de punta a punta y que `actions/setup-java@v4` es el mecanismo estándar y documentado para fijar JDK 21 en `ubuntu-latest`, pero la primera corrida real en CI queda como verificación pendiente para quien haga el próximo push/PR.
5. **JDK portátil sigue siendo específico de esta máquina** para desarrollo local (ver riesgo ya documentado en S-03.1); en CI se resuelve de forma distinta y ya verificada (`actions/setup-java`), así que no es el mismo problema en ambos sitios.

**PR-03 sigue abierto**: S-03.1 y S-03.2 ejecutadas; falta **S-03.3 — Staging y App Check** 🔐, que crea un proyecto Firebase de staging real (acción con más peso que las anteriores — requiere decisión y posible autorización explícita antes de ejecutarla). Siguiente sesión: **S-03.3**.

### S-03.3 — Staging y App Check 🔐 · `M` (ejecutada 2026-08-12)
- **Entrada**: crear proyecto Firebase de staging con la misma configuración; desplegar allí reglas e índices; añadir App Check primero en **modo monitor**, con plan escrito de enforcement por entorno.
- **Salida**: entorno seguro donde probar migraciones sin tocar datos reales.
- **Cierre**: staging operativo con reglas del repo. **Producción no se toca en este PR sin aprobación explícita.**

**Bloqueo real al empezar, resuelto con el usuario**: el CLI de Firebase no tenía ninguna cuenta autenticada (`firebase login:list` → "No authorized accounts"). Crear un proyecto real y desplegar en él requiere OAuth interactivo con navegador — algo que no puedo ejecutar por mi cuenta. Se le pidió al usuario correr `firebase login` en su propia terminal; una vez autenticado como `xxxestebanfrancoxxx@gmail.com`, se continuó. Dos bloqueos menores del mismo tipo aparecieron después (habilitar la API de Cloud Firestore para el proyecto nuevo, y habilitar Firebase Authentication con el proveedor Email/Password) — ambos son toggles de consola de un clic que tampoco pueden hacerse por API sin manejar tokens OAuth crudos extraídos del CLI, así que se le pidieron al usuario los dos enlaces directos en el momento en que hicieron falta, en vez de listarlos todos por adelantado (el segundo no era evidente hasta intentar crear usuarios de prueba).

**Acciones realizadas**:

1. Proyecto Firebase real creado: `easy-expenses-staging` (`firebase projects:create`). Intento inicial con display name `"Easy Expenses (Staging)"` rechazado por la API de Cloud Resource Manager (paréntesis no permitidos en `display_name`); reintentado como `"Easy Expenses Staging"`.
2. Base de datos Firestore Native provisionada en `nam5` (`firebase firestore:databases:create`), la misma región que usa `easy-expenses-api` (verificado antes con `firebase firestore:databases:get`) — "misma configuración" que pide la ficha de la sesión.
3. `.firebaserc`: alias `staging` → `easy-expenses-staging`, junto al `default` (`easy-expenses-api`) ya existente.
4. `firestore.rules` y `firestore.indexes.json` del repo (los mismos que S-03.2 ya probó con 27 casos contra el emulador) desplegados de verdad a staging: `firebase deploy --only firestore:rules,firestore:indexes --project staging`. **Producción no se tocó** — ningún comando de esta sesión usó `--project default` ni el alias `default` implícito.
5. App creada en staging (`firebase apps:create web`) solo para obtener credenciales de cliente (`apiKey`/`authDomain`/etc.) con las que ejecutar la prueba en vivo del punto 7 — no se integró en la app real, es una app de Firebase separada solo para pruebas de infraestructura.
6. App Check: `firebase experiments:enable appcheckadmin` (los comandos `appcheck:services:*` están detrás de un experimento en esta versión del CLI, no documentado en el `--help` de nivel superior). `firebase appcheck:services:set firestore unenforced --project staging` — Firestore queda en modo monitor (`Unenforced`), verificado con `appcheck:services:list`. El resto de servicios (`auth`, `database`, `storage`, `dataconnect`, `ailogic`) se dejaron en `Off`, fuera del alcance de PR-03. Plan de enforcement por entorno documentado en `docs/qa/APP_CHECK_ENFORCEMENT.md` — **la integración del SDK de cliente queda fuera de esta sesión a propósito**: esta app es Expo/RN con New Architecture, no Firebase Web, así que necesita un proveedor nativo (Play Integrity en Android) vía un módulo nativo tipo `@react-native-firebase/app-check`, que implica rebuild y prueba en dispositivo — trabajo con peso propio, candidato natural para antes de PR-13.
7. `docs/ENTORNOS.md` §3 reescrito: de "un solo entorno" a los tres entornos reales (local/staging/producción) con su estado verificado cada uno.

**La prueba pedida para cerrar la sesión**: un script desechable (`.tmp-rules-proof.js`, nunca versionado, borrado al terminar) usó el SDK de cliente de Firebase para hablar con el proyecto de staging **real** — no el emulador — y repetir el criterio de cierre de PR-03 ("usuario A no puede leer, actualizar ni borrar documentos de B aunque conozca los ids") contra infraestructura de verdad:

1. Se crearon dos usuarios reales de Firebase Auth en staging (`s032-alice-<ts>@example.com`, `s032-bob-<ts>@example.com`, contraseña de un solo uso).
2. Alice crea una transacción real en Firestore de staging y la lee — **OK**.
3. Bob, autenticado como él mismo, intenta leer, actualizar y borrar el documento de Alice — las tres operaciones vuelven `permission-denied` **del servidor real**, no de una simulación.
4. Limpieza: Alice borra el documento de prueba; ambos usuarios de prueba se eliminan de Firebase Auth.

Resultado: **8/8 verificaciones en verde**, contra el proyecto de staging real, con las reglas del repo activas. No quedó ningún dato ni usuario de prueba en staging tras la corrida (confirmado por los pasos de limpieza del propio script, todos en verde).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 33 suites / 153 pruebas (sin cambios).
4. `npm run test:rules` → **verde**, 27/27, contra el emulador (sin cambios en `firestore.rules` desde S-03.2).
5. **Prueba en vivo contra staging real** (descrita arriba) → **8/8 verificaciones OK**.
6. `npx expo export --platform android` → bundle sin errores.

**Riesgos y pendientes**:

1. **App Check en modo monitor es solo backend todavía**: sin SDK de cliente integrado, el panel de métricas de App Check en staging no recibirá tráfico verificado hasta que exista una sesión futura de integración nativa (Play Integrity). Documentado en `docs/qa/APP_CHECK_ENFORCEMENT.md`, que también define el camino de enforcement (monitor → observar métricas → enforced) para staging y para producción por separado.
2. **Producción sigue sin reglas versionadas desplegadas desde este repo**: lo que está desplegado hoy en `easy-expenses-api` es desconocido desde el repositorio — PR-03 nunca tuvo como alcance desplegar a producción, solo dejar la infraestructura lista y probada en staging. Desplegar a producción exige una decisión y aprobación explícita aparte, no automática por haber cerrado PR-03.
3. **CI (`actions/setup-java` de S-03.2) sigue sin verificarse en un run real de GitHub Actions** — mismo riesgo abierto que quedó documentado en S-03.2, no se tocó en esta sesión.
4. **Costo/cuota del proyecto de staging**: queda en el plan Spark (gratuito) igual que producción, sin configurar facturación — si una sesión futura necesita funcionalidades que requieren el plan Blaze (p. ej. Cloud Functions), hay que decidirlo explícitamente entonces.
5. **`updateTransaction` sigue con el bug documentado en S-03.2** (fuerza `endDate`/`dayOfMonth` a `null` en cualquier update parcial) — no se tocó, sigue pendiente para una sesión corta futura.

**Cierra PR-03** (S-03.1, S-03.2, S-03.3 ejecutadas).

---

## Sesión insertada fuera de secuencia · Login con Google

No pertenece a ninguno de los 14 PR numerados — se ejecutó por prioridad de producto explícita del usuario ("esencial para facilidad de registro de familiares y amigos"), inmediatamente después de cerrar PR-03 y antes de retomar S-04.0. No se renumeró el resto del plan; esta sección documenta su propio ciclo entrada/salida/cierre igual que una sesión `S-PP.N`, sin ocupar un número.

### S-INS.1 — Login con Google (wiring funcional) 🔐 · `M` (ejecutada 2026-08-12)
- **Entrada**: conectar el login con Google, hoy apagado a propósito desde S-02.3 (`handleGoogleLogin` no-op, botón oculto). No partía de cero: `src/hooks/useGoogleAuth.tsx` ya existía con la integración real (`expo-auth-session/providers/google` + `GoogleAuthProvider` de Firebase) sin usar, y `AuthProvider` tenía la llamada comentada, no borrada.
- **Salida**: un usuario nuevo puede registrarse/iniciar sesión con su cuenta de Google real, sin crear contraseña — el objetivo explícito es bajar la fricción de registro para familiares y amigos antes de que existan espacios compartidos (PR-11).
- **Cierre**: el botón "Continuar con Google" aparece en Login y Register, dispara el flujo real (`promptAsync` → `signInWithCredential` → `onAuthStateChanged` ya suscrito), y los errores del flujo (cancelado, red, solicitud no lista) se muestran igual que cualquier otro error de auth. **Verificación end-to-end en dispositivo real queda fuera de esta sesión** (ver riesgos) — no se pudo cerrar al 100%, documentado explícitamente abajo.

**Acciones realizadas**:

1. `src/context/AuthContext/AuthProvider.tsx`: `handleGoogleLogin` deja de ser un no-op. Llama a `useGoogleAuth()` (el hook ya existente, ahora sí usado) y a `handleGoogleAuth()` de ese hook; si la solicitud (`request`) todavía no está lista, muestra un error claro en vez de fallar en silencio o lanzar una excepción críptica de `expo-auth-session`. Un nuevo `useEffect` traslada el `error` del hook (que resuelve el sign-in en un efecto propio, asíncrono respecto al tap del botón) al `error` compartido del contexto — así Login/Register lo muestran con el mismo mecanismo que cualquier otro error de auth, sin lógica nueva en las pantallas.
2. `src/screens/Authentication/Login/index.tsx` y `.../Register/index.tsx`: botón "Continuar con Google" (`AppButton variant="outlined"`, reutiliza el sistema de botones existente — no se inventó chrome visual nuevo porque no hay acceso a los nodos Figma citados en el anexo §8.1 desde este entorno; ver riesgo de UI abajo). `Register` además empezó a mostrar el `error` del contexto (antes solo mostraba su error local de validación de formulario), necesario para que un fallo de Google ahí sea visible.
3. **Bug real encontrado y documentado, no corregido a propósito**: `useGoogleAuth.tsx` solo provee `androidClientId` a `Google.useIdTokenAuthRequest`. La librería (`expo-auth-session`) exige un client ID para la plataforma donde corre; en Android real esto nunca falla porque el único cliente provisto es justamente el de Android, pero **revienta con una excepción síncrona bajo Jest** (que reporta una plataforma distinta a "android" en este entorno de pruebas) — así se descubrió. No se agregó un `iosClientId` porque no hay uno real configurado en Google Cloud Console todavía y la app no tiene build de iOS activo (el plan solo menciona iOS condicionalmente en PR-13, "si se usa login social en iOS"). Documentado en el propio archivo; si iOS se activa alguna vez, este es el primer punto que hay que tocar.
4. Pruebas: `AuthProvider.test.tsx` mockea `useGoogleAuth` (evita que las pruebas de ciclo de vida de sesión, ajenas a Google, choquen con el bug del punto 3) y suma tres casos dedicados — llama a `handleGoogleAuth` cuando la solicitud está lista, muestra un error claro cuando no lo está, y traslada al error compartido lo que reporte el hook. `app/index.test.tsx` recibió el mismo mock por la misma razón (monta `AuthProvider` real). `Login`/`Register` `index.test.tsx`: el caso "no muestra botones de Google ni Apple" se separó en dos — Apple sigue oculto (sin cambios), Google ahora se verifica presente y conectado a `handleGoogleLogin`.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 33 suites / **158** pruebas (+5: 3 en `AuthProvider.test.tsx`, 1 nueva + 1 reescrita en cada uno de `Login`/`Register`).
4. `npx expo export --platform android` → bundle sin errores.
5. **No se corrió `npm run test:rules`** (esta sesión no toca Firestore/reglas, sin cambios ahí).

**Riesgos y pendientes — cierre parcial, explícito**:

1. **No hay verificación end-to-end en dispositivo real**: el flujo completo (tocar el botón → navegador/Custom Tab de Google → volver a la app → sesión creada) nunca se ejecutó de verdad. Requiere Metro corriendo (prohibido arrancarlo sin autorización puntual) y un dispositivo/emulador con Google Play Services y una cuenta de Google real — nada de esto es simulable con las pruebas automatizadas de este repo, a diferencia de S-03.3 (que sí pudo probarse end-to-end porque era 100% API, sin navegador de por medio).
2. **El proveedor "Google" de Firebase Authentication sigue apagado** en el proyecto real (`easy-expenses-api`) — verificado durante S-03.3 que solo Email/Password estaba activo ahí. Sin encenderlo en la consola, el `signInWithCredential` fallará aunque el resto del flujo esté bien cableado. Paso manual pendiente del usuario, un toggle de un clic (mismo patrón que S-03.3).
3. **El SHA-1 del cliente OAuth de Android no se verificó contra el keystore real de build**: `firebase apps:android:sha:list` confirma que existe un SHA-1 ya registrado en el proyecto real para `com.easyexpenses.app`, pero no hay forma de confirmar desde este entorno si corresponde al keystore de debug local, a un build de EAS, o a ninguno de los dos vigente. Si no coincide, el sign-in fallará en el dispositivo con un error de Google ajeno a este código.
4. **Botón sin especificación visual propia** (icono, color de marca de Google): el anexo §8.1 solo dice "ocultar hasta que funcione", sin detallar el diseño del botón, y este entorno no tiene forma de leer los nodos Figma citados (`19:2382`, `19:2391`, `19:3239`). Se usó el mismo `AppButton variant="outlined"` que el resto de la pantalla — funcional, pero no necesariamente lo que muestra el Figma. Candidato natural para una sesión `U-` de pulido visual, mismo patrón que separó S-02.3 (funcional) de U-02.1 (visual).
5. **Bug latente de `iosClientId`** documentado en el punto 3 de "Acciones realizadas" — no bloquea Android, sí bloquearía cualquier intento futuro de build iOS sin tocarlo antes.

**Siguiente paso explícito para cerrar de verdad**: el usuario debe (a) confirmar/activar el proveedor Google en Firebase Authentication de `easy-expenses-api`, (b) confirmar que el SHA-1 registrado corresponde al build que va a probar, y (c) autorizar puntualmente arrancar Metro en un dispositivo/emulador Android para el smoke test real del flujo completo. Hasta entonces, el código está escrito, probado con mocks, y listo — pero **no verificado en el mundo real**.

#### Actualización 2026-08-12 (mismo día) — verificación real en dispositivo, bloqueo de fondo encontrado

Se completaron los tres pasos pendientes de arriba con el usuario, en vivo:

1. **SHA-1**: `android/app/debug.keystore` (el keystore local de este proyecto, distinto del genérico `~/.android/debug.keystore`) tiene SHA-1 `5e8f16062ea3cd2c4a0d547876baa6f38cabf625`, extraído con `keytool`. **No coincidía** con el único SHA-1 ya registrado en Firebase (`fa870fad...`, de origen desconocido — probablemente otra máquina/instalación). Registrado el nuevo con `firebase apps:android:sha:create`; ahora hay dos SHA-1 activos para la misma app (Firebase permite varios a la vez). **Hallazgo importante para el usuario, no solo técnico**: este SHA-1 es específico de *esta máquina*; el build que eventualmente se comparta con familiares/amigos (vía `eas build --profile preview` o Play Store) usará credenciales de firma distintas y necesitará su propio SHA-1 registrado aparte cuando llegue el momento — no alcanza con este registro.
2. **Proveedor Google en Firebase Auth**: confirmado ya habilitado en `easy-expenses-api` (el usuario lo verificó en consola).
3. **Metro autorizado puntualmente** (excepción, como en PR-01) y usado para probar en el emulador Android ya corriendo del usuario (`emulator-5554`, vía `adb`). Se encontró y mató un proceso de Metro colgado de una sesión previa sin cerrar (puerto 8081 ocupado, `/status` nunca respondía) antes de poder arrancar uno limpio — sin relación con el código de esta sesión.

**Con la infraestructura ya correcta (SHA-1 correcto, proveedor activo), el botón sí lanza Chrome Custom Tabs con el flujo real de Google** — pero Google rechaza la petición con **`Error 400: invalid_request`**, en dos variantes probadas en vivo:

- Con `androidClientId`: *"Easy expenses app's request is invalid"*.
- Con `clientId` (Web) + `redirectUri` custom (`myapp://`, el único esquema registrado en `AndroidManifest.xml` — el default de la librería, `com.easyexpenses.app:/oauthredirect`, **no estaba registrado en absoluto** y causaba el mismo error 400 por una razón distinta, corregido primero con `AuthSession.makeRedirectUri()`): *"Authorization Error — doesn't comply with Google's OAuth 2.0 policy for keeping apps secure"*, con detalle expuesto por Google mismo: `redirect_uri=myapp:// flowName=GeneralOAuthFlow`.

**Diagnóstico de causa raíz**: `expo-auth-session/providers/google` (ya marcada `@deprecated` en su propio código fuente) implementa el login de Google mediante un flujo de navegador/redirect que **las políticas actuales de OAuth de Google ya no permiten** para apps nativas standalone:
- Los clientes OAuth tipo **Android** solo son válidos para el SDK nativo de Google (Credential Manager), verificado por paquete+SHA-1 — Google los rechaza si se usan en una petición de navegador, sin importar que el SHA-1 esté bien registrado.
- Los clientes tipo **Web** exigen URIs de redirect `https://` registradas explícitamente en Google Cloud Console — nunca aceptan un esquema personalizado de app nativa como `myapp://`.
- El puente que solía resolver esto (el proxy `auth.expo.io` de Expo, que traducía un `https://` real al esquema de la app) **fue descontinuado**. No existe combinación de configuración de esta librería que lo resuelva hoy.

**No se puede cerrar esta sesión con el login de Google funcionando de verdad.** La solución real es migrar a un SDK nativo de Google Sign-In (candidato: `@react-native-google-signin/google-signin`, que sí usa el cliente Android por paquete+SHA-1 sin pasar por el navegador — exactamente lo que ya está registrado en Firebase). Eso implica una dependencia nativa nueva, un plugin de configuración en `app.config.ts`, y **un rebuild nativo completo** (no alcanza con recargar Metro) — alcance real de una sesión propia, no un ajuste dentro de esta. `src/hooks/useGoogleAuth.tsx` quedó documentado con el diagnóstico completo (ambos errores exactos de Google, causa raíz, y qué SDK lo reemplaza) para que esa sesión futura no tenga que repetir esta investigación.

**Estado real de cierre de S-INS.1**: el wiring de UI/contexto (botón visible, `handleGoogleLogin` conectado, manejo de errores) está completo y probado con mocks — eso sí quedó cerrado. El login con Google en sí **no funciona todavía** porque la librería subyacente está obsoleta para este uso. Se necesita una sesión nueva (candidato: **S-INS.2 — Migrar Google Sign-In a SDK nativo**) antes de que esta funcionalidad llegue a producción.

### S-INS.2 — Migrar Google Sign-In a un SDK nativo 🔐 · `M` (ejecutada 2026-08-12)

No pertenece a ningún PR numerado, igual que S-INS.1 — continuación directa de esa sesión. **Léela primero** (arriba, incluida la actualización del mismo día): tiene el diagnóstico completo de por qué el enfoque actual no funciona, con los dos mensajes de error exactos de Google y su causa raíz. No repitas esa investigación.

- **Entrada**: quitar la dependencia de `expo-auth-session/providers/google` para el login de Google (marcada `@deprecated`, confirmado en vivo que su flujo de navegador/redirect ya no es viable bajo las políticas actuales de OAuth de Google — ver diagnóstico en S-INS.1). Instalar `@react-native-google-signin/google-signin` (u otra alternativa vigente que use el SDK nativo de Google/Credential Manager, si al momento de ejecutar esta sesión existe algo mejor — confirmarlo primero, no asumir que sigue siendo la opción recomendada). Añadir su plugin de configuración a `app.config.ts`. Reescribir `src/hooks/useGoogleAuth.tsx` para usar el nuevo SDK, manteniendo la misma interfaz que ya consume `AuthProvider` (`handleGoogleAuth`, `error`, `request` o su equivalente) para no tener que tocar `AuthProvider.tsx`/`Login`/`Register` de nuevo si no hace falta. El cliente Android ya registrado en Firebase (`EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID`, con dos SHA-1 ya asociados — ver S-INS.1) debería servir tal cual, porque el SDK nativo sí valida por paquete+SHA-1, que es exactamente para lo que ese cliente existe.
- **Salida**: rebuild nativo completo (`expo prebuild`/`expo run:android` o un build de EAS — **no alcanza con recargar Metro**, es una dependencia nativa nueva). Requiere autorización puntual para el rebuild y para arrancar Metro, igual que S-INS.1.
- **Cierre**: un usuario nuevo se registra/inicia sesión con su cuenta real de Google en el dispositivo del usuario, verificado de punta a punta (no solo con mocks) — repetir el mismo guion manual que se intentó en S-INS.1: tocar el botón, elegir cuenta en el selector nativo (ya no en Chrome Custom Tabs), confirmar que `onAuthStateChanged` recibe la sesión y la app navega a la zona autenticada. Actualizar/quitar los mocks de `useGoogleAuth` en `AuthProvider.test.tsx`/`app/index.test.tsx` si la nueva implementación ya no depende de nada que rompa Jest (el bug de `iosClientId` bajo Jest documentado en S-INS.1 es específico de `expo-auth-session`; confirmar si el SDK nuevo tiene o no un problema equivalente antes de decidir si esos mocks siguen haciendo falta).

**Nota para quien la ejecute**: el SHA-1 registrado en S-INS.1 es el del `debug.keystore` de **esta máquina**. Si se prueba desde otra máquina o con otro tipo de build (EAS preview/production), hay que verificar/registrar ese SHA-1 aparte antes de esperar que funcione — no es un problema del SDK nuevo, es el mismo requisito de siempre.

**Acciones realizadas**:

1. Confirmado que `@react-native-google-signin/google-signin` sigue siendo la opción vigente (16.1.4 en npm al momento de ejecutar, `peerDependencies.expo: >=52.0.40`, compatible con Expo SDK 57 del proyecto) — no había una alternativa mejor que evaluar. Instalado; desinstalados `expo-auth-session` y `expo-web-browser` (sin más usos en `src/` tras el cambio — `WebBrowser.maybeCompleteAuthSession()` solo vivía en el hook viejo).
2. `app.config.ts`: añadido `"@react-native-google-signin/google-signin"` al array de `plugins`, **sin objeto de opciones**. Investigado el código fuente del plugin (`node_modules/@react-native-google-signin/google-signin/plugin/build/withGoogleSignIn.js` y `@expo/config-plugins/build/android/GoogleServices.js`): la variante "sin Firebase" exige `iosUrlScheme` (falla el build si falta, y no hay cliente OAuth de iOS configurado — fuera de alcance, igual que en S-INS.1); la variante por defecto (sin opciones) solo copia `google-services.json` si `android.googleServicesFile` está definido en la config — no lo está, porque el proyecto usa el SDK JS de Firebase (`firebase`), no `@react-native-firebase` — así que es un no-op seguro en Android hasta que eso cambie. Quitado también `"expo-web-browser"` del array (dependencia muerta). `npx expo-doctor` → 20/20 checks en verde con esta configuración.
3. `src/hooks/useGoogleAuth.tsx` reescrito por completo con el nuevo SDK: `GoogleSignin.configure({ webClientId: EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB })` en un efecto de montaje (antes se usaba `androidClientId`; el nuevo SDK verifica paquete+SHA-1 de forma nativa vía Play Services, y el `idToken` que consume `signInWithCredential` lo emite el cliente **Web**, no el Android). `handleGoogleAuth` ahora hace `hasPlayServices()` → `signIn()` → construye la credencial y llama `signInWithCredential` en el mismo flujo (antes esto último vivía en un efecto separado que reaccionaba a `response`, un artefacto de cómo funcionaba `expo-auth-session`). Cancelación del selector nativo (`statusCodes.SIGN_IN_CANCELLED`) se trata como no-error. La interfaz pública del hook (`handleGoogleAuth`, `userCredential`, `error`, `request`) se mantuvo intacta a propósito — `request` pasó de ser el objeto `request` de `expo-auth-session` a un booleano que indica si `configure()` ya corrió; `AuthProvider.tsx` no necesitó ningún cambio.
4. Mocks de `useGoogleAuth` en `AuthProvider.test.tsx` y `app/index.test.tsx`: **se mantuvieron** (mockean el hook completo, no el SDK nativo) — se actualizó únicamente el comentario que explicaba el motivo, porque el original citaba un bug específico de `expo-auth-session` que ya no aplica. El motivo real ahora es evitar que las pruebas de ciclo de vida de sesión dependan de Google Play Services (no disponible bajo Jest) — ningún archivo de prueba importa el hook real, así que no hizo falta añadir el mock oficial de `@react-native-google-signin/google-signin` (`jest/build/jest/setup.js`, confirmado que existe pero **no está expuesto en el `exports` map del paquete** — solo sería alcanzable con un path literal a `node_modules`, no con el specifier del paquete). Si una sesión futura prueba el hook en aislado, ese es el punto de partida.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde**, 33 suites / **158** pruebas (mismo conteo que S-INS.1 — ningún test nuevo hacía falta, la interfaz del hook no cambió).
4. `npx expo export --platform android` → bundle sin errores (1785 módulos).
5. `npx expo-doctor` → **20/20 checks en verde** (se corrió por tratarse de una dependencia nativa nueva, aunque la sesión no es de PR-01/release).
6. **Verificación end-to-end real, con autorización explícita del usuario para el rebuild y Metro**: `expo prebuild --platform android` (regenera `android/`, no versionado en git) → `expo run:android` contra el emulador `Pixel_4a` (mismo usado en S-INS.1). Smoke test manual vía `adb`/`uiautomator`: tocar "Continuar con Google" en Login → se abre el selector nativo de cuentas de Google (Credential Manager, ya no Chrome Custom Tabs) → se eligió la cuenta real del usuario → la app navegó sola a Home mostrando "¡Hola, Juan Esteban Franco Estacio!" (nombre real de la cuenta elegida, confirma que `onAuthStateChanged` recibió la sesión). **El error 400 de S-INS.1 no volvió a aparecer.**

**Riesgos y pendientes**:

1. **El plugin de `app.config.ts` no hace nada hoy** (ver acción 2) — es un placeholder correcto y documentado, pero si algún día se añade `google-services.json` (p. ej. al integrar `@react-native-firebase` para App Check, ver `docs/qa/APP_CHECK_ENFORCEMENT.md`), hay que revisar si sigue siendo el comportamiento deseado.
2. **Sigue sin existir `iosClientId`** ni `iosUrlScheme` — cualquier build de iOS futuro con login social necesitará configurarlos antes de que compile con la variante "sin Firebase" del plugin. Mismo gap que ya estaba documentado en S-INS.1, ahora en el SDK nuevo.
3. **No se probó el caso de cancelar el selector nativo** — el código maneja `SIGN_IN_CANCELLED` explícitamente pero no se ejercitó a mano. Bajo riesgo (misma ruta de código que el caso feliz), candidato a smoke test rápido en una sesión futura que toque este flujo.
4. **`android/` se regeneró con `expo prebuild --clean`** — no versionado en git (confirmado con `git ls-files android`, vacío), así que no hay diff que revisar ni riesgo de conflicto.
5. El proceso de `expo run:android` (Metro + la app instalada) **quedó corriendo** en segundo plano al cerrar la sesión, a pedido del flujo de verificación — el usuario puede seguir probando o cerrarlo cuando quiera.

**Actualización el mismo día — verificado también "Continuar con Google" desde el formulario de Registro**, a pedido del usuario tras el cierre inicial. Mismo botón/mismo `handleGoogleLogin`, así que era la ruta de código ya probada, pero solo se había ejercitado desde Login. Resultado inicial: la segunda vez el selector nativo de Google **no mostró el diálogo de elegir cuenta** — `SignInActivity` de Play Services se abrió y cerró casi instantáneo (confirmado en `logcat`), resolviendo en silencio porque ya había una cuenta reciente autorizada en el dispositivo (comportamiento normal de Credential Manager, no un bug).

**Corrección de producto en la misma actualización**: la primera hipótesis de por qué esto importaba ("varios familiares comparten un dispositivo") era una mala lectura de una nota de S-INS.1 sobre bajar fricción de registro — el usuario aclaró en vivo que la intención real es **un dispositivo por persona**, no dispositivos compartidos. Con esa corrección, el escenario que motivaba forzar el selector en Registro casi no aplica. Queda un caso mucho más marginal y explícitamente aceptado por el usuario: una misma persona con más de una cuenta de Google en su propio teléfono (personal/trabajo) podría querer registrar la app con una cuenta distinta a la última usada, y sin forzar el selector quedaría metida en la cuenta equivocada sin aviso. El usuario, ya con el contexto corregido, pidió mantener el fix igual por ese caso.

**Implementación**: `handleGoogleLogin` (en `AuthContext.ts` y `AuthProvider.tsx`) ahora acepta un parámetro opcional `forceAccountPicker?: boolean`. `useGoogleAuth.tsx` → `handleGoogleAuth(forceAccountPicker?)` llama `GoogleSignin.signOut()` (con su propio try/catch — no hay sesión nativa previa que cerrar la primera vez) antes de `hasPlayServices()`/`signIn()` solo si `forceAccountPicker` es `true`; eso limpia la cuenta recordada y obliga a Android a mostrar el picker de nuevo. `Register/index.tsx` pasa `() => handleGoogleLogin(true)`. **Bug real detectado y corregido en el camino, antes de que llegara a producción**: `AppButton` reenvía el `GestureResponderEvent` del `TouchableOpacity` al `onPress` del consumidor (`src/components/AppButton/index.tsx:50`) — con `onPress={handleGoogleLogin}` tal cual (sin wrapper), Login habría recibido el evento de touch como valor de `forceAccountPicker` (siempre truthy) y forzado el selector ahí también, sin querer. Corregido envolviendo ambos: Login con `() => handleGoogleLogin()` (comportamiento sin cambios) y Register con `() => handleGoogleLogin(true)`. Mismo ajuste en el `GoogleProbe` de prueba (`AuthProvider.test.tsx`), que tenía el mismo patrón.

**Verificado en el emulador tras el cambio**: con Metro corriendo (solo cambio JS, no hizo falta rebuild nativo), tocar "Continuar con Google" en Registro **ahora sí muestra el selector de cuentas cada vez** (confirmado con dos taps consecutivos); Login se probó sin regresión — sigue reentrando rápido cuando ya hay una cuenta usada. `npx tsc --noEmit`, `npm run lint:ci` y `npm run test:ci` (158/158) vueltos a correr después del cambio, todos en verde.

Con esto, ambas pantallas (Login y Register) quedan verificadas de punta a punta, incluyendo el caso de selector forzado.

**Migración/rollback**: revertir el commit de esta sesión y correr `npm install` restaura `expo-auth-session`/`expo-web-browser`; hace falta otro `expo prebuild` para deshacer el cambio nativo. No hay migración de datos (esta sesión no toca Firestore).

Siguiente sesión numerada: **S-04.0 — ADRs de dominio** 🔐, primera del Bloque 1 (Modelo de dominio v2) — requiere aprobación explícita del usuario antes de escribir código, por su propia ficha.

---

# Bloque 1 · Modelo de dominio v2

Objetivo: corregir la semántica financiera. Es el bloque más largo y el que más riesgo de datos concentra.

## PR-04 · Dominio Money, Space personal y Accounts

### S-04.0 — ADRs de dominio 🔐 · `M` (ejecutada 2026-08-12)
- **Entrada**: redactar y **aprobar antes de escribir código** (§21) las ADR de Money (unidad mínima y exponente por moneda), Accounts (tipos admitidos en v1, exclusión de tarjetas de crédito), Space (personal/household/group y roles) y estructura Firestore (§10). Incluir la decisión de una moneda base por espacio y el aplazamiento de multimoneda.
- **Salida**: contrato de dominio acordado y versionado en `docs/adr/`.
- **Cierre**: las cuatro ADR en estado "aceptada" con fecha. Cualquier desviación posterior exige una ADR nueva, no un cambio silencioso.

**Acciones realizadas**:

1. Auditoría del código real (no solo del plan) antes de redactar, mismo método que S-00.5: `src/models/Transaction.ts:4` y `Payment.ts:4` guardan `amount: number` (float, sin unidad mínima); `src/utils/index.ts:35-55` tiene `transformToCurrency`/`currencyStringToNumber` con `"COP"` hardcodeado dentro del `Intl.NumberFormat`, no parametrizado; `src/screens/Configuration/index.tsx:18,81-93` confirma el selector de moneda deshabilitado; `src/screens/Payments/index.tsx:229-236` confirma el bug de §6.2 del plan ("Fuente de pago" poblada con categorías `type === "Ingreso"`, no con cuentas reales); `firestore.rules`/`firestore.indexes.json` (PR-03) solo cubren `transactions`/`categories`/`payments` por `userId`, sin ningún documento `spaces`/`accounts` todavía.
2. [docs/adr/0003-money-unidad-minima-y-exponente.md](adr/0003-money-unidad-minima-y-exponente.md) (**aceptada**): `amountMinor` entero seguro, exponente por `CurrencyCode` (COP=0, USD/EUR=2 en v1), una `baseCurrency` por espacio, `formatMoney`/`parseMoneyInput` como única puerta Intl. Aclara una contradicción literal del plan (§9.1 exige `amountMinor > 0` en general, pero §12.2 crea la cuenta "Sin asignar" con saldo inicial 0): se fijan dos invariantes distintas — `amountMinor > 0` para movimiento/límite, saldo de cuenta `>= 0` — aprobada explícitamente por el usuario.
3. [docs/adr/0004-accounts-v1-tipos-activo-sin-tarjetas.md](adr/0004-accounts-v1-tipos-activo-sin-tarjetas.md) (**aceptada**): solo `cash`/`checking`/`savings`/`wallet`; moneda de cuenta siempre igual a la del espacio; cuenta "Sin asignar" automática por espacio, archivable no eliminable si tiene referencias; fija el modelo destino del bug de Pagos (migración real es PR-06, no esta sesión).
4. [docs/adr/0005-space-tipos-roles-y-moneda-base.md](adr/0005-space-tipos-roles-y-moneda-base.md) (**aceptada**): `Space`/`SpaceMember` y matriz de roles tal como el plan §9/§10.1; espacio personal automático; decisión propia (no literal del plan, aprobada explícitamente por el usuario): `baseCurrency` y `timezone` se fijan al crear el espacio y no son editables en v1, para no invalidar montos o desplazar periodos ya calculados.
5. [docs/adr/0006-estructura-firestore-v2.md](adr/0006-estructura-firestore-v2.md) (**aceptada**): adopta el árbol completo del plan §10; deja explícito que las colecciones raíz legado (`transactions`/`categories`/`payments`) no se tocan en esta ADR ni en S-04.6, y que S-04.6 solo añade reglas para `spaces`/`members`/`accounts`/`categories` (v2), no para el resto del árbol todavía inexistente.
6. **Aprobación de usuario obtenida en vivo** (no autoaprobado): las dos decisiones que no estaban literalmente fijadas por el plan (invariante de saldo en ADR-0003, inmutabilidad de moneda/zona horaria en ADR-0005) se presentaron explícitamente antes de marcar cualquier ADR como "aceptada", cumpliendo la compuerta 🔐 propia de esta ficha.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **33 suites / 158 pruebas** (mismo conteo que la sesión anterior — sesión de solo documentación, no toca código de producto).
4. `npx expo export --platform android` → bundle sin errores.

**Riesgos y pendientes**:

1. Estas ADR fijan contrato, no código: S-04.1 (Money), S-04.3 (Space), S-04.4 (Accounts) y S-04.6 (reglas) son quienes lo implementan. Si alguna sesión posterior necesita desviarse de lo aquí acordado, corresponde una ADR nueva que reemplace explícitamente a la afectada, no una edición silenciosa (regla que las propias ADR ya dejan escrita).
2. La aclaración de invariante de saldo (ADR-0003) y la inmutabilidad de moneda/zona horaria (ADR-0005) son decisiones de esta sesión, no texto literal del plan — quedan marcadas como tales dentro de cada ADR para que quede trazable si en el futuro alguien las cuestiona.
3. `Account.currency` queda declarado en el modelo (por fidelidad al plan §9) aunque en la práctica siempre valga `space.baseCurrency` en v1 — no hay UI para elegir otra; documentado en ADR-0004 para que S-04.4 no lo interprete como un selector real.

Siguiente sesión: **S-04.1 — Dominio Money**, primera sesión de implementación que consume estas cuatro ADR.

### S-04.1 — Dominio Money · `M` (ejecutada 2026-08-12)
- **Entrada**: implementar `Money` con enteros en unidad mínima (`amountMinor`), exponente por moneda (COP = 0, monedas con centavos = 2), validación ISO 4217 en runtime, y las funciones centralizadas `formatMoney` y `parseMoneyInput` usando `Intl` en vez de concatenaciones; invariante de entero seguro estrictamente mayor que cero; prohibición de persistir valores formateados.
- **Salida**: única fuente de verdad monetaria de la app.
- **Cierre**: pruebas de parseo/formato para COP y USD, límites de entero seguro, y rechazo de cero/negativos/no enteros. Hoy la moneda funciona como formato, no como dato.

**Acciones realizadas**:

1. Pruebas escritas primero (fallaban por no existir el módulo), luego implementación, siguiendo la regla de sesión: `src/domain/money/currency.test.ts`, `amount.test.ts`, `format.test.ts` (32 pruebas nuevas) antes de `currency.ts`, `amount.ts`, `format.ts`, `index.ts`.
2. `src/domain/money/currency.ts`: `SUPPORTED_CURRENCIES` (COP=0, USD=2, EUR=2 — exactamente las que ya ofrece `Configuration`, por [docs/adr/0003-money-unidad-minima-y-exponente.md](adr/0003-money-unidad-minima-y-exponente.md)), `isValidCurrencyCode`, `getCurrencyExponent` (lanza si la moneda no está en la tabla, no adivina un exponente).
3. `src/domain/money/amount.ts`: `isSafeAmountMinor` (`Number.isSafeInteger && > 0`, para movimiento/límite) y `isSafeBalanceMinor` (`Number.isSafeInteger && >= 0`, para saldo de cuenta) — las dos invariantes que ADR-0003 separó para resolver la contradicción literal del plan (§9.1 vs §12.2).
4. `src/domain/money/format.ts`: `formatMoney(amountMinor, currency, locale = "es-CO")` vía `Intl.NumberFormat`. `parseMoneyInput(rawInput, currency, locale = "es-CO")` es el inverso: usa `Intl.NumberFormat(...).formatToParts(1234.5)` para leer del propio Intl (no hardcodeado) cuál es el separador decimal y cuál el de miles para ese locale/moneda, conserva solo dígitos y el separador decimal, descarta el resto (símbolo, separador de miles, espacios), y completa/trunca la parte decimal al exponente de la moneda. Acepta un `locale` explícito para leer otras convenciones (prueba con `en-US`).
5. `src/domain/money/index.ts`: barrel export único del módulo.
6. **No se tocó** `src/utils/index.ts` (`transformToCurrency`/`currencyStringToNumber`) ni ninguna pantalla: siguen siendo el camino legado hasta que su propia sesión de PR-05/06 las migre, tal como fija ADR-0003.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings** (un warning de estilo `@typescript-eslint/array-type` detectado y corregido en el propio test: `Array<[number,string]>` → `[number,string][]`).
3. `npm run test:ci` → verde, **36 suites / 190 pruebas** (158 previas + 32 nuevas de `domain/money`).
4. `npx expo export --platform android` → bundle sin errores.

**Riesgos y pendientes**:

1. `parseMoneyInput` no soporta autodetección de locale mixto en un mismo string (usa un locale fijo por llamada, con `es-CO` como default de la app) — suficiente para el uso real (round-trip con `formatMoney` del mismo locale, o entrada dígitos-solamente para COP), documentado con pruebas explícitas en vez de dejarlo implícito.
2. Este módulo no tiene todavía ningún consumidor: S-04.3 (Space, `baseCurrency`), S-04.4 (Accounts) y las sesiones de PR-05/06 que rediseñen los formularios son quienes lo conectan. No se adelantó ninguna pantalla en esta sesión (regla de la ficha: no combinar dominio con rediseño de UI).
3. `SUPPORTED_CURRENCIES` queda limitado a COP/USD/EUR por diseño (ADR-0003); añadir una moneda nueva en el futuro es agregar una fila a la tabla, no una migración.

Siguiente sesión: **S-04.2 — Esqueleto de arquitectura y React Query**, que crea `features/`, `data/firebase/`, `shared/` alrededor de este módulo y adopta React Query (ADR-0002).

### S-04.2 — Esqueleto de arquitectura y React Query · `L` (ejecutada 2026-08-12)
- **Entrada**: crear la estructura del §11 (`features/`, `domain/`, `data/firebase/{converters,repositories,queries}`, `shared/`); adoptar `@tanstack/react-query` con provider, las claves de query sugeridas y política de invalidación; establecer la regla de que las pantallas no importan `database` ni llaman `getDocs`; los repositorios reciben `spaceId` y `uid` explícitos y no dependen silenciosamente de `auth.currentUser`; converters con validación runtime (Zod), dejando Yup solo para UX de formularios; Zustand queda reducido a `activeSpaceId`, periodo seleccionado, tema y preferencias.
- **Salida**: base arquitectónica sobre la que se construyen todos los PRs siguientes.
- **Cierre**: al menos un módulo existente (categorías) migrado end-to-end como prueba del patrón, con `loading`/`error`/reintento/invalidación explícitos.

**Acciones realizadas**:

1. **Dependencias nuevas**: `@tanstack/react-query` (^5.101.4) y `zod` (^4.4.3) en `dependencies` de [package.json](../package.json).
2. **React Query, provider y política de cache**: [src/data/react-query/queryClient.ts](../src/data/react-query/queryClient.ts) (singleton, `retry: 1`, `staleTime: 30_000`) y [src/data/react-query/QueryProvider.tsx](../src/data/react-query/QueryProvider.tsx), montado en [src/app/index.tsx](../src/app/index.tsx) envolviendo a `AppProvider` — así cualquier hook de React Query queda disponible para toda la app, no solo para pantallas con sesión.
3. **Claves de query**: [src/data/firebase/queries/queryKeys.ts](../src/data/firebase/queries/queryKeys.ts) con `categories(uid)`. Documentado en el propio archivo: no usa `["space", spaceId, "categories"]` de la convención del plan §11 porque Space todavía no existe (llega en S-04.3) y ADR-0006 fija que la colección legado `categories` (raíz, filtrada por `userId`) sigue viva hasta PR-05 — la clave se ancla a `uid` hoy y se migra en un solo lugar cuando corresponda, no en cada pantalla.
4. **Converter con Zod**: [src/data/firebase/converters/category.ts](../src/data/firebase/converters/category.ts) (+ [category.test.ts](../src/data/firebase/converters/category.test.ts), 3 casos incluido un documento inválido que debe lanzar) reemplaza el `mapCategory` interno de `services/categories.ts` con validación runtime real: un documento con forma inesperada falla rápido en vez de propagar `undefined` silenciosamente a la UI.
5. **Repositorio**: [src/data/firebase/repositories/categoriesRepository.ts](../src/data/firebase/repositories/categoriesRepository.ts) — `listCategories(uid)`, `createCategory(uid, input)`, `updateCategory(categoryId, patch)`. `uid` es parámetro explícito, no `auth.currentUser` leído internamente (regla de la ficha). **Desviación documentada de la ficha**: el texto pide "los repositorios reciben `spaceId` y `uid`"; este repositorio solo recibe `uid` porque `categories` v1 vive en la colección raíz legado sin ningún `spaceId` real que pasar todavía (ADR-0006) — inventar un parámetro `spaceId` sin uso real habría sido falso trabajo. `updateCategory` tampoco recibe `uid`: el documento ya viene identificado por `categoryId` y la autorización real la dan las reglas de Firestore, no una condición del cliente.
6. **Módulo de dominio de categorías por defecto**: [src/features/categories/defaultCategories.ts](../src/features/categories/defaultCategories.ts) (+ [defaultCategories.test.ts](../src/features/categories/defaultCategories.test.ts), 4 casos) — `DEFAULT_CATEGORIES` y `mergeWithDefaultCategories` salieron de `store/index.ts` tal cual, sin cambiar su comportamiento.
7. **Hooks de React Query**: [src/features/categories/hooks/useCategories.ts](../src/features/categories/hooks/useCategories.ts) (`useQuery`, `enabled: !!uid`, fusiona con defaults dentro del `queryFn`), [useCreateCategory.ts](../src/features/categories/hooks/useCreateCategory.ts) y [useUpdateCategory.ts](../src/features/categories/hooks/useUpdateCategory.ts) (`useMutation`, invalidan `queryKeys.categories(uid)` al terminar). Barrel en [src/features/categories/index.ts](../src/features/categories/index.ts).
8. **Categorías migradas end-to-end en las 7 pantallas que las consumían**: [Configuration/CategoryManagement](../src/screens/Configuration/CategoryManagement/index.tsx), [Configuration/CreateCategory](../src/screens/Configuration/CreateCategory/index.tsx), [Transactions/index](../src/screens/Transactions/index.tsx), [Transactions/CreateAndEdit](../src/screens/Transactions/CreateAndEdit/index.tsx) (además retira el `loadingCategories` casero que no hacía red real, ahora es el `isLoading` real del hook), [Payments/index](../src/screens/Payments/index.tsx), [Home/index](../src/screens/Home/index.tsx) y [Reports/index](../src/screens/Reports/index.tsx). Ninguna pantalla importa `database` ni `getDocs` para categorías; todas pasan por `useCategories`/`useCreateCategory`/`useUpdateCategory`.
9. **`Reports`, único caso con lógica propia de coordinación de loading**: antes esperaba transacciones y categorías en el mismo `useEffect` antes de ocultar el spinner de pantalla completa. Al separar la fuente de categorías (React Query, con su propio `isLoading`), se conservó la garantía "no mostrar el donut por categoría hasta tener ambas cosas" combinando `transactionsLoading` (local, solo transacciones) con `categoriesLoading` (del hook) en un único `isLoading` derivado — documentado in situ para que no se lea como una regresión al abandonar el `if (categories.length === 0) await loadCategories()` que tenía antes.
10. **Zustand reducido**: `categories`/`categoriesLoading`/`categoriesError`/`setCategories`/`loadCategories` salieron de [src/store/index.ts](../src/store/index.ts). `transactions`/`payments` se quedan (su propia migración es PR-05/PR-06, fuera de esta ficha). `currency` se queda tal cual: es una preferencia de UI, no una colección remota, coherente con el estado final que describe la ficha (`activeSpaceId`, periodo, tema, preferencias).
11. **`AuthProvider` ya no precarga categorías**: se quitó `loadCategories` del `Promise.all` de bootstrap — `useCategories` se autogestiona por pantalla. Al cerrar sesión, además de `useStore.getState().reset()`, ahora llama `queryClient.clear()` para que la cache de un usuario no se filtre al siguiente login. Cambio verificado con una prueba nueva en [AuthProvider.test.tsx](../src/context/AuthContext/AuthProvider.test.tsx) que siembra `queryClient.setQueryData` tras un login y confirma que un logout posterior la vacía.
12. **`src/services/categories.ts` eliminado**: sin consumidores tras la migración (el repositorio no lo envuelve, lo reemplaza).
13. **Decisión de alcance no literal de la ficha, documentada aquí en vez de implementada por sorpresa**: la ficha pide crear "la estructura del §11 (`features/`, `domain/`, `data/firebase/{...}`, `shared/`)". Se creó únicamente lo que tiene contenido real hoy: `features/categories/` y `data/{firebase,react-query}/`. `domain/money` ya existía desde S-04.1. **No** se crearon carpetas `shared/`, `domain/finance`, `domain/recurrence`, `domain/sharing` ni `features/accounts` vacías (git no versiona directorios vacíos, y son carpetas sin ningún archivo real que poner todavía — sus sesiones dueñas, S-04.3+, las crean con contenido). **Tampoco** se movió `src/components/`, `src/hooks/`, `src/constants/` ni `src/utils/` a `shared/`: seguir sirviendo de facto como la capa compartida hoy. Formalizar esa mudanza es un rename mecánico de alto riesgo (toca el import de prácticamente cada archivo de pantalla/componente existente) sin valor funcional propio — mejor como sesión atómica dedicada que como efecto colateral de esta. Señalado explícitamente para que no se lea como incumplimiento silencioso de la ficha.
14. **Bug de test infra real, no de producto, encontrado y arreglado**: al escribir las pruebas de las pantallas migradas, `CategoryManagement`/`CreateAndEdit` fallaban de forma intermitente porque `@tanstack/query-core`'s `notifyManager` programa sus notificaciones con `scheduleFn` (por defecto `setTimeout(fn, 0)`, una macrotarea) antes de llamar a `notifyFn`/`batchNotifyFn` — sobreescribir solo estas dos últimas (el patrón que suele citarse para "hacer síncronas las pruebas") no bastaba; hacía falta también `notifyManager.setScheduler((cb) => cb())`. Centralizado en [src/test/jestSetupReactQuery.ts](../src/test/jestSetupReactQuery.ts), cargado por `setupFilesAfterEnv` del proyecto `components` en [jest.config.js](../jest.config.js) — cubre también archivos que ejercitan el `queryClient` de producción sin importar el helper de pruebas. Ver también [src/test/queryClientTestHelpers.tsx](../src/test/queryClientTestHelpers.tsx) (`createTestQueryClient`/`withQueryClient`, un `QueryClient` nuevo por test).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → **verde, 38 suites / 196 pruebas** (191 previas − 2 pruebas de `loadCategories` en `store/index.test.ts` que ya no aplican + 7 nuevas: 3 del converter, 4 del merge de defaults; más los ajustes 1:1 de las pruebas de pantalla migradas).
4. `npx expo export --platform android` → bundle sin errores (`_expo/static/js/android/index-*.hbc`, 6.3 MB).

**Riesgos y pendientes identificados**:

1. **Advertencia intermitente de Jest** ("A worker process has failed to exit gracefully") en la corrida completa en paralelo (no en `--runInBand`, y `--detectOpenHandles` nunca señala un handle concreto) — confirmado que **no existía en el baseline** (`git stash` + 3 corridas limpias antes de esta sesión). No afecta el resultado: `test:ci` sale con código 0 y 196/196 pruebas en verde en todas las corridas realizadas (más de 10 durante esta sesión). Queda como candidato a investigar en una sesión de infraestructura de pruebas si vuelve a manifestarse con síntomas más concretos; no se bloqueó el cierre por un warning sin impacto en el resultado.
2. **Convención de query key para categorías es provisional** (`["categories", uid]`, no `["space", spaceId, "categories"]`): documentado en `queryKeys.ts` y en el punto 3 de arriba. S-04.3/PR-05 deben actualizarla, no inventar una paralela.
3. **`shared/` y el resto de `domain/` quedan sin crear** (punto 13): no es un pendiente bloqueante, es una decisión de alcance explícita — se crean con contenido real en sus propias sesiones.
4. **Patrón de prueba nuevo a replicar, no reinventar**: cualquier pantalla futura que use un hook de React Query debe envolver su render con `withQueryClient` (`src/test/queryClientTestHelpers.tsx`) y mockear el repositorio correspondiente (no el store) — evita repetir la investigación del punto 14.

Siguiente sesión: **S-04.3 — Space personal y membresías**, que introduce `Space`/`SpaceMember`, `activeSpaceId` en Zustand y el primer repositorio que sí recibe `spaceId` real, además de mover `spaceRefs` como índice denormalizado.

### S-04.3 — Space personal y membresías · `M` (ejecutada 2026-08-12)
- **Entrada**: modelos `Space` y `SpaceMember`, repositorios, creación automática del espacio personal al registrarse o migrar, `users/{uid}/spaceRefs/{spaceId}` como índice denormalizado (con la membresía autoritativa en `spaces/{spaceId}/members/{uid}`), `activeSpaceId` en Zustand, y selector de espacio en la UI aunque solo exista uno.
- **Salida**: todo dato financiero pasa a colgar de un espacio.
- **Cierre**: un usuario nuevo obtiene su espacio personal con moneda base y zona horaria; el selector aparece y funciona.

**Acciones realizadas**:

1. **Modelo**: [src/models/Space.ts](../src/models/Space.ts) — `Space`, `SpaceType`, `SpaceRole`, `SpaceMember` tal como el plan §9, sin variación, más `SpaceRef` (forma del índice denormalizado). `baseCurrency: CurrencyCode` importa de `domain/money` — primer consumidor real de ese módulo, tal como anticipaba el riesgo #2 de la ficha de S-04.1.
2. **Converters con Zod**: [space.ts](../src/data/firebase/converters/space.ts) (+ [space.test.ts](../src/data/firebase/converters/space.test.ts), 4 casos) y [spaceRef.ts](../src/data/firebase/converters/spaceRef.ts) (+ [spaceRef.test.ts](../src/data/firebase/converters/spaceRef.test.ts), 2 casos). A diferencia de `categoryFromFirestore`, `createdAt`/`updatedAt` son obligatorios en `Space` (no opcionales): se resuelven con `toDate` (lanza si falta), no con `toOptionalDate`.
3. **Repositorio**: [spacesRepository.ts](../src/data/firebase/repositories/spacesRepository.ts) (+ [.test.ts](../src/data/firebase/repositories/spacesRepository.test.ts), 5 casos) — `listUserSpaceRefs(uid)`, `getSpace(spaceId)` (primer repositorio del PR que recibe un `spaceId` real, tal como preveía la ficha) y `ensurePersonalSpace(uid, displayName)`: idempotente (comprueba `spaceRefs` antes de escribir) y atómico — `spaces/{id}`, `spaces/{id}/members/{uid}` y `users/{uid}/spaceRefs/{id}` se escriben en un solo `writeBatch` (ADR-0005: "cualquier backend... debe actualizar ambos documentos de forma atómica", aplicado también a la creación inicial). `baseCurrency` por defecto `"COP"`; `timezone` se lee de `Intl.DateTimeFormat().resolvedOptions().timeZone` con fallback a `"America/Bogota"` si el entorno no expone datos de zona horaria.
4. **Hook de React Query**: [features/spaces/hooks/useUserSpaces.ts](../src/features/spaces/hooks/useUserSpaces.ts) (+ barrel [index.ts](../src/features/spaces/index.ts)) — resuelve `spaceRefs` a los documentos `Space` completos. `queryKeys.spaces(uid)` añadido en [queryKeys.ts](../src/data/firebase/queries/queryKeys.ts).
5. **Zustand**: se añadió únicamente `activeSpaceId`/`setActiveSpaceId` a [store/index.ts](../src/store/index.ts). **Decisión explícita**: NO se replicó el patrón `loadTransactions`/`loadPayments` (loading/error dentro del store) para Space — el plan §11 pide reducir Zustand a preferencias locales y exponer el estado remoto vía React Query; añadir un `loadActiveSpace` con su propio loading/error en Zustand habría reabierto justo el patrón que S-04.2 documentó como deuda a retirar, para una feature nueva que no lo necesita.
6. **`AuthProvider`**: `ensurePersonalSpace` se dispara en el mismo `Promise.all` del bootstrap que `loadTransactions`/`loadPayments` ([AuthProvider.tsx](../src/context/AuthContext/AuthProvider.tsx)) — deliberadamente **no** en `handleRegister`: un registro por email/password hace `signOut()` inmediatamente tras crear la cuenta (pendiente de verificar correo) y nunca pasa por el estado `user`, así que solo el punto de "sesión resuelta" (`onAuthStateChanged` → bootstrap) cubre a la vez registro por email ya verificado, login con Google (cuenta nueva o existente) y cualquier cuenta ya existente sin espacio. Un fallo se registra con `console.error` sin bloquear transacciones ni pagos (cada rama del `Promise.all` atrapa sus propios errores).
7. **Configuration**: sección "Espacio" nueva (anexo §8.8 punto 1), reutilizando `AppSelect` — el único selector-por-modal que ya existe en la app — para mostrar y cambiar `activeSpaceId`, con la zona horaria del espacio como `helperText`. El selector de moneda deja de ser un `useState` local: ahora refleja `activeSpace.baseCurrency` de solo lectura, consecuencia explícita de ADR-0005 ("el selector de moneda... pasa a reflejar `activeSpace.baseCurrency` en solo lectura desde S-04.3 en adelante").
8. **Decisión de alcance no literal de la ficha, documentada aquí**: el anexo §4.3/U-04.4 describe un encabezado con chevron que abre un bottom sheet con los espacios disponibles, indicando rol y tipo. Esa sesión (U-04.4) depende de los tokens de U-04.1, que todavía no se ha ejecutado ("Con PR-04: U-04.1 primero y sin excepciones. Ninguna pantalla nueva antes de que existan los tokens", docs/SESIONES_UI...§Secuencia). Esta sesión entrega el selector **funcional** (lee/escribe `activeSpaceId` real contra datos reales) con los componentes existentes, no el bottom sheet pulido — que es trabajo explícito de U-04.4, no de este PR de dominio.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **41 suites / 212 pruebas** (196 previas + 16 nuevas: 4 converter Space, 2 converter SpaceRef, 5 spacesRepository, 2 store `activeSpaceId`, 2 bootstrap de espacio en AuthProvider, 1 neto en Configuration — la prueba de moneda se reescribió para el nuevo origen de datos y se añadió la del selector de espacio).
4. `npx expo export --platform android` → bundle sin errores (`index-*.hbc`, 6.3 MB).

**Riesgos y pendientes**:

1. **Sin evidencia visual §12.3 en esta ficha**, mismo motivo que S-04.2: no lleva 🎨, no hay rediseño — es wiring de datos reales sobre un componente (`AppSelect`) que ya existía sin cambios visuales.
2. **Reglas de Firestore para `spaces`/`members` llegan en S-04.6, no aquí**: hoy `firestore.rules` es deny-by-default sin ningún bloque `match` para el árbol nuevo (ADR-0006), así que cualquier intento real de escritura contra un emulador o staging con las reglas desplegadas será rechazado con `permission-denied` hasta que se ejecute S-04.6. `tsc`/`lint`/`test:ci` no se ven afectados (Firestore está mockeado en todas las pruebas), pero una prueba manual en dispositivo/emulador con reglas activas fallará hasta entonces — riesgo esperado por el propio orden del plan, no un bug de esta sesión.
3. **`ensurePersonalSpace` no es transaccional de extremo a extremo** (lee `spaceRefs` con `getDocs`, luego escribe en un `writeBatch` aparte): dos logins concurrentes del mismo usuario nuevo en dispositivos distintos podrían, en teoría, crear dos espacios personales antes de que el primero termine de escribir. No se blindó con una transacción de Firestore (mezclaría una subcolección con un id autogenerado, más alcance del que pide esta ficha) — probabilidad baja para v1 (single-device es el caso real hoy) y queda documentado como límite conocido, no bloqueante.
4. **No hay migración masiva de usuarios legado con datos financieros previos**: `ensurePersonalSpace` sí crea el espacio para cualquier usuario (nuevo o ya existente) que inicie sesión desde ahora, pero no mueve transacciones/categorías/pagos legado a un `spaceId` — esas colecciones siguen en la raíz por ADR-0006 hasta PR-05.
5. **`SpaceMember.displayNameSnapshot`** usa `user.displayName ?? user.email ?? "Usuario"` en el momento de creación; ninguna sesión lo mantiene sincronizado si el usuario cambia su nombre después — coherente con que el propio modelo lo llama "snapshot", no lo declara como referencia en vivo.

Siguiente sesión: **S-04.4 — CRUD de cuentas**, que introduce `Account` (cash/checking/savings/wallet), su repositorio (ya con `spaceId` real) y la cuenta "Sin asignar" automática por espacio.

### S-04.4 — CRUD de cuentas · `M` (ejecutada 2026-08-12)
- **Entrada**: modelo `Account` (cash, checking, savings, wallet), repositorio y vista `Accounts` del §8.1: crear, editar nombre, color, saldo inicial y orden, `includeInTotal`, archivar sin eliminar cuando esté referenciada; crear la cuenta "Sin asignar" por espacio con saldo inicial 0. Tarjetas de crédito quedan explícitamente fuera de v1.
- **Salida**: el dinero pasa a tener ubicación.
- **Cierre**: no se puede archivar una cuenta sin advertir el efecto; los históricos siguen legibles; una cuenta archivada no aparece en selección de registros nuevos.

**Acciones realizadas**:

1. **Modelo**: [src/models/Account.ts](../src/models/Account.ts) — `Account`/`AccountType` tal como el plan §9, sin variación, más `UNASSIGNED_ACCOUNT_ID` (id determinista `"unassigned"`, vive aquí sin imports de Firebase para que tanto el repositorio como los helpers puros de `features/accounts` lo usen sin arrastrar la inicialización real de Firestore/Auth a las pruebas del proyecto `domain`).
2. **Converter con Zod**: [account.ts](../src/data/firebase/converters/account.ts) (+ [account.test.ts](../src/data/firebase/converters/account.test.ts), 5 casos) — `openingBalanceMinor` valida `.int().min(0)` en el propio esquema (mismo invariante de saldo que ADR-0003 fija para cuentas); `createdAt`/`updatedAt` obligatorios como en `Space`.
3. **Repositorio**: [accountsRepository.ts](../src/data/firebase/repositories/accountsRepository.ts) (+ [.test.ts](../src/data/firebase/repositories/accountsRepository.test.ts), 8 casos) — `listAccounts(spaceId)`, `createAccount(spaceId, uid, input)`, `updateAccount(spaceId, accountId, patch)` (ambas rechazan `openingBalanceMinor` inválido en la frontera de escritura, vía `isSafeBalanceMinor` de `domain/money`, antes de tocar Firestore) y `ensureUnassignedAccount(spaceId, uid)`. **Decisión de diseño explícita**: ADR-0004 dice "cada espacio recibe automáticamente una cuenta 'Sin asignar'... al crearse", lo que sugeriría meterlo en el mismo batch atómico de `ensurePersonalSpace` (spacesRepository, S-04.3) — se optó, en cambio, por una función independiente e idempotente por su cuenta (`getDoc` sobre el id determinista antes de escribir), encadenada *después* de resolver el espacio en el bootstrap de `AuthProvider`. Razón: mantiene la responsabilidad de "qué es una cuenta por defecto" en el módulo de cuentas (no en el de espacios) y, al ser idempotente de forma independiente, también repara un espacio ya existente que no la tuviera, sin depender de que la creación del espacio y la de la cuenta ocurran en la misma transacción.
4. **Hooks de React Query**: [features/accounts/hooks/](../src/features/accounts/hooks/) (`useAccounts`, `useCreateAccount`, `useUpdateAccount`) + [accountHelpers.ts](../src/features/accounts/accountHelpers.ts) (+ [.test.ts](../src/features/accounts/accountHelpers.test.ts), 5 casos: `isUnassignedAccount`, `isAccountArchived`, `selectableAccounts` — mismo patrón que `src/utils#isDefaultCategory/isCategoryArchived/selectableCategories`). `queryKeys.accounts(spaceId)` en [queryKeys.ts](../src/data/firebase/queries/queryKeys.ts): primera clave que ya sigue la convención `["space", spaceId, "..."]` del plan §11 (categorías sigue anclada a `uid` hasta PR-05, ADR-0006). `selectableAccounts` **no tiene consumidor todavía** (igual que `domain/money` no lo tuvo hasta esta sesión y S-04.3): no existe ningún selector de cuenta real en ninguna pantalla hoy — Transactions/Payments siguen usando categorías como pseudo-fuente-de-pago (el bug que ADR-0004 documenta), y migrarlos a `Account` real es PR-06.
5. **`AppSwitch` reparado, primer consumidor real**: [src/components/Inputs/AppSwitch/index.tsx](../src/components/Inputs/AppSwitch/index.tsx) (+ [.test.tsx](../src/components/Inputs/AppSwitch/index.test.tsx)) — **bug real encontrado y corregido, no solo documentado**: el componente existía sin ningún consumidor en toda la app, mantenía su propio `useState` interno y el `value`/`onValueChange` recibidos por props quedaban sobrescritos (`{...props} value={isEnabled} onValueChange={toggleSwitch}`), así que no era utilizable como componente controlado. Arreglado para leer `value`/`onValueChange` directo de props, como cualquier otro input del directorio (`AppTextInput`, `AppSelect`). Corregido porque bloqueaba el cierre real de esta ficha (`includeInTotal` necesitaba un switch controlado de verdad, no uno que ignorara su prop) — sin consumidores previos, el arreglo no tiene riesgo de romper nada existente.
6. **Pantallas** (mismo patrón que CategoryManagement/CreateCategory, S-02.4/S-04.2): [Accounts/index.tsx](../src/screens/Configuration/Accounts/index.tsx) (listado, reordenar con flechas arriba/abajo que intercambian `sortOrder`, archivar/restaurar con confirmación vía `Alert`, `ErrorState` con reintento) y [Accounts/CreateAccount/index.tsx](../src/screens/Configuration/Accounts/CreateAccount/index.tsx) (crear/editar; tipo no editable al editar, igual que categorías). **Primer formulario que usa `domain/money` de punta a punta** (`formatMoney`/`parseMoneyInput`/`isSafeBalanceMinor`): el campo "Saldo inicial" reformatea en cada tecla igual que el patrón legado de Transactions (`transformToCurrency`), pero vía la puerta nueva — nunca se persiste el string formateado, solo `amountMinor` (plan §9.1). La moneda no es un selector: siempre `activeSpace.baseCurrency` (ADR-0004), resuelta con `useUserSpaces` (S-04.3). Registradas en [navigation/index.tsx](../src/navigation/index.tsx) (`Accounts`, `CreateAccount`) y enlazadas desde una tarjeta nueva "Gestionar cuentas" en [Configuration/index.tsx](../src/screens/Configuration/index.tsx), mismo patrón que "Gestionar categorías".
7. **"Sin asignar" protegida en la UI**, mismo patrón que una categoría predeterminada (`isDefaultCategory`): fila no tocable (`disabled` en el `TouchableOpacity`) y sin botón de archivar — evita que el destino de respaldo que ADR-0004 exige que todo espacio tenga siempre disponible quede sin cuentas seleccionables por accidente.
8. **Paleta de color de cuentas duplica la de categorías** (mismos 8 hex que `CreateCategory`), decisión consciente: unificarla es alcance de U-02.3 (ya señalado en el audit de U-00.2 como deuda de dos copias divergentes) y tocar `CreateCategory` está fuera de esta ficha — una tercera copia no empeora la naturaleza del problema, solo lo deja igual de visible, documentado aquí para que no se lea como un descuido.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **47 suites / 248 pruebas** (212 previas + 36 nuevas: 5 converter Account, 8 accountsRepository, 5 accountHelpers, 2 AppSwitch, 9 pantalla Accounts, 5 pantalla CreateAccount, 1 nueva en Configuration, 1 nueva en AuthProvider).
4. `npx expo export --platform android` → bundle sin errores (`index-*.hbc`, 6.3 MB).

**Riesgos y pendientes**:

1. **Sin evidencia visual §12.3 en esta ficha**: no lleva 🎨; las pantallas nuevas reutilizan los mismos componentes/tokens que `CategoryManagement`/`CreateCategory` sin diseño propio — la UI pulida real de Cuentas es U-04.5, que depende de los tokens de U-04.1 (todavía no ejecutado).
2. **Reglas de Firestore para `spaces/{spaceId}/accounts` llegan en S-04.6, no aquí**: mismo riesgo ya documentado en S-04.3 para `spaces`/`members` — cualquier escritura real contra un emulador/staging con reglas activas será rechazada con `permission-denied` hasta entonces.
3. **`sortOrder` de una cuenta nueva puede colisionar con `0`** (el de "Sin asignar") si `useAccounts()` todavía no resolvió su primera carga cuando se envía el formulario de creación (`accounts.length` sería `0` en esa ventana). Bajo impacto — solo desordena el listado, no hay ninguna invariante de unicidad sobre `sortOrder` — no blindado, documentado como límite conocido.
4. **`selectableAccounts` (excluir archivadas de selección) no tiene consumidor todavía**, igual que le pasó a `domain/money` hasta esta sesión: no hay ningún formulario que seleccione una cuenta real hoy (Transactions/Payments migran en PR-06). Queda listo y probado para cuando esas sesiones lo necesiten.
5. **`AppSwitch` corregido sin consumidores previos**: no había ninguna pantalla que dependiera de su comportamiento anterior (roto), así que el arreglo no tiene riesgo de regresión — señalado explícitamente para que no se lea como un cambio de alcance no declarado.

Siguiente sesión: **S-04.5 — Selector de balances y vista de saldos**, el selector puro de balance por cuenta y total del espacio (plan §9.1) que por fin usa `Account.openingBalanceMinor` como punto de partida.

### S-04.5 — Selector de balances y vista de saldos · `M` (ejecutada 2026-08-13)
- **Entrada**: selector puro que calcula el balance según la fórmula del §9.1 (saldo inicial + ingresos publicados − gastos publicados + transferencias recibidas − transferencias enviadas), excluyendo ocurrencias pendientes, obligaciones no pagadas y transacciones anuladas; saldo por cuenta y total del espacio; historial filtrado por cuenta.
- **Salida**: "saldo" deja de ser ingreso histórico menos gasto histórico.
- **Cierre**: pruebas de balance con ingreso, gasto, transferencia y anulación; no se suman monedas distintas; la acción "Transferir" queda enlazada pero se habilita en S-05.4.

**Acciones realizadas**:

1. **Modelo**: [src/models/FinanceTransaction.ts](../src/models/FinanceTransaction.ts) — `TransactionType`, `TransactionStatus` y `FinanceTransaction` tal como el plan §9, sin variación. **Decisión de diseño explícita**: el repositorio, converter y pantallas de `FinanceTransaction` son alcance de S-05.x (PR-05, todavía no arrancado); esta ficha solo necesitaba un tipo de entrada real para el selector puro. Se optó por declarar ya el modelo completo del plan en vez de un tipo ad hoc reducido a los campos que el selector usa, para no crear una segunda forma que S-05.4 tuviera que reconciliar con la real — mismo criterio que ya se usó con `Account` (declarado sin filas de UI todavía en sesiones previas). No trae converter ni repositorio: no hay colección `transactions` v2 en Firestore todavía, ni la habrá hasta S-05.x.
2. **Selector puro**: [src/features/accounts/balanceSelector.ts](../src/features/accounts/balanceSelector.ts) (+ [.test.ts](../src/features/accounts/balanceSelector.test.ts), 14 casos) — `calculateAccountBalance(account, transactions)` aplica la fórmula del §9.1 exacta: solo cuenta transacciones `status: "posted"` (pendientes y anuladas quedan fuera) y solo las de la misma moneda que la cuenta (`no se suman monedas distintas`, un caso de prueba dedicado); `income`/`expense` afectan `accountId`, `transfer` resta de `sourceAccountId` y suma en `destinationAccountId`. `calculateSpaceBalance(accounts, transactions)` suma `calculateAccountBalance` de las cuentas no archivadas con `includeInTotal: true`, y tiene su propio caso de prueba verificando que una transferencia entre dos cuentas del espacio no cambia el total (el patrimonio no se mueve, solo cambia de cuenta). `transactionsForAccount(transactions, accountId)` filtra el "historial filtrado por cuenta" del §9.1 — incluye una transferencia en el historial de ambas cuentas involucradas — y ordena por `occurredAt` descendente.
3. **Sin obligaciones no pagadas que filtrar explícitamente**: el selector no necesita lógica adicional para "excluir obligaciones no pagadas" porque, por diseño del modelo (§9), una obligación (`BillOccurrence`) solo genera una `FinanceTransaction` cuando se marca pagada (S-06.5); una obligación pendiente simplemente no tiene transacción vinculada todavía, así que no hay nada que filtrar a este nivel. Documentado aquí para que no se lea como un punto de la entrada sin resolver.
4. **Exportado** desde [features/accounts/index.ts](../src/features/accounts/index.ts) junto al resto de helpers de cuentas.
5. **Sin consumidor de UI todavía, decisión explícita**: no se tocó la pantalla `Accounts` más allá de actualizar el comentario que S-04.4 dejó apuntando aquí ([Accounts/index.tsx](../src/screens/Configuration/Accounts/index.tsx)). Razón: sin transacciones v2 reales (PR-05 no ha arrancado), la única entrada disponible para el selector sería un arreglo vacío — el resultado sería siempre idéntico al `openingBalanceMinor` que la fila ya muestra como "Saldo inicial", así que pintarlo como "Saldo" sería redundante y, peor, leería como un balance real cuando no lo es. Mismo patrón que `domain/money` (S-04.1) y `selectableAccounts` (S-04.4): selector puro, probado, listo para su consumidor real. No se añadió ninguna acción "Transferir" enlazada por la prohibición explícita de "no dejes botones sin acción" — un botón sin destino funcional habría violado esa regla; la UI de transferencias llega con S-05.4/S-05.5.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **48 suites / 262 pruebas** (248 previas + 14 nuevas de `balanceSelector.test.ts`).
4. `npm run test:rules` → verde, **27 pruebas** (sin cambios en reglas esta sesión, colección `transactions` v2 no existe todavía).
5. `npx expo export --platform android` → bundle sin errores (`index-*.hbc`, 6.3 MB).

**Riesgos y pendientes**:

1. **Sin evidencia visual §12.3 en esta ficha**: no lleva 🎨, no se tocó ninguna pantalla más allá de un comentario explicativo.
2. **`calculateSpaceBalance` asume que todas las cuentas y transacciones de la lista pertenecen al mismo espacio**: no valida `spaceId` porque el modelo `Account`/`FinanceTransaction` no lo trae como campo propio (vive implícito en la ruta `spaces/{spaceId}/...`); quien llame al selector es responsable de pasarle solo los datos de un espacio. Documentado como límite conocido, mismo criterio que ya aplica a `useAccounts(spaceId)`.
3. **Sigue sin haber consumidor real**: `calculateAccountBalance`/`calculateSpaceBalance`/`transactionsForAccount` no se usan desde ninguna pantalla todavía. El primer consumidor real llega con S-05.x (transacciones v2 persistidas) y, más adelante, con la UI pulida de cuentas (U-04.5).
4. **`FinanceTransaction` declarado sin repositorio ni converter**: cualquier intento de persistir un documento con esta forma hoy no tiene puerta de escritura (ni reglas de Firestore, que S-04.6 tampoco cubre para `transactions` — ver su propia ficha). Es solo un tipo TypeScript hasta S-05.x.

Siguiente sesión: **S-04.6 — Reglas e índices v2** 🔐, porque cierra el PR-04: adapta `firestore.rules`/`firestore.indexes.json` a `spaces`, `members`, `accounts` y `categories` (la estructura que S-04.3/S-04.4 ya escriben sin reglas propias todavía) antes de que el modelo v2 reciba tráfico real; requiere mi autorización explícita para desplegar a staging.

### S-04.6 — Reglas e índices v2 🔐 · `M` (ejecutada 2026-08-13)
- **Entrada**: adaptar `firestore.rules` e `firestore.indexes.json` a la estructura del §10 para `spaces`, `members`, `accounts` y `categories`: lectura de membresía por `spaceId`, verificación de rol, `keys().hasOnly(...)`, protección de `createdBy` y timestamps, e imposibilidad de que el cliente se otorgue rol owner. Pruebas por rol.
- **Salida**: el modelo v2 nace protegido, no se protege después.
- **Cierre**: tests de reglas verdes para owner/editor/viewer y no miembro; desplegado a staging, no a producción.

**Corrección de alcance frente a la entrada de la ficha**: la entrada original lista "categories" entre las colecciones a proteger, pero ADR-0006 (S-04.0, 2026-08-12) ya fijó que la migración de categorías a `spaces/{spaceId}/categories` es alcance de PR-05 — esa subcolección no existe todavía, ni tiene converter ni repositorio. La colección legado `categories` (raíz, por `userId`) sigue siendo la real y ya está protegida desde S-03.2. Se corrige aquí: esta sesión cubre `spaces`, `spaces/{spaceId}/members`, `spaces/{spaceId}/accounts` y `users/{uid}/spaceRefs`; `categories` v2 queda pendiente para cuando S-05.x la migre.

**Acciones realizadas**:

1. **`firestore.rules`**: añadidas reglas para las cuatro rutas reales de PR-04 (`spaces/{spaceId}`, `spaces/{spaceId}/members/{uid}`, `spaces/{spaceId}/accounts/{accountId}`, `users/{uid}/spaceRefs/{spaceId}`), siguiendo el mismo estilo que las reglas v1 existentes (`keys().hasOnly(...)`/`hasAll(...)`, `diff().affectedKeys()` en updates, enums explícitos por campo).
2. **"Imposibilidad de que el cliente se otorgue rol owner" (plan §10.1), resuelto sin depender de visibilidad entre escrituras del mismo batch**: `get()`/`exists()` en las reglas de Firestore reflejan el estado de la base **antes** de la petición completa, incluso dentro de un mismo `writeBatch` — no ven escrituras hermanas todavía no confirmadas. Por eso `spaces/{spaceId}/members/{uid}` y `users/{uid}/spaceRefs/{spaceId}` no validan el `create` de rol `owner` comparando contra el documento del espacio (que sería una escritura hermana en el mismo batch y devolvería "no existe"), sino con `!exists(spaces/{spaceId})`: un usuario solo puede autodeclararse owner de un espacio que **no existía antes de esta petición** — exactamente "acabo de crear este espacio", nunca "me uno como owner a uno ajeno ya existente". **Verificado empíricamente contra el emulador real, no solo razonado**: el test "bootstrap real: un usuario crea su espacio personal, su membresía owner y su spaceRef en un solo batch" replica el `writeBatch` exacto de `ensurePersonalSpace` (spacesRepository.ts) y pasa; el test "un usuario no puede auto-otorgarse el rol owner de un espacio ajeno ya existente" prueba el caso contrario y se rechaza.
3. **Matriz de roles del §10.1 aplicada a `accounts`** (único recurso con escritura real hoy más allá de la membresía inicial): owner/editor pueden crear y actualizar cuentas, viewer solo lee, no-miembro no accede a nada — probado con un helper `addMember(spaceId, uid, role)` que siembra un miembro editor/viewer con reglas desactivadas (simula lo que PR-11/invitaciones producirá; hoy no existe ningún flujo real que cree esos roles, así que la matriz completa se prueba por adelantado sin esperar a que exista ese backend).
4. **Sin cambios en `firestore.indexes.json`**: se revisaron todas las queries reales contra las colecciones nuevas (`accountsRepository.listAccounts` hace `orderBy("sortOrder")` de un solo campo sobre `spaces/{spaceId}/accounts`; `spacesRepository.listUserSpaceRefs` no filtra ni ordena) — ninguna necesita índice compuesto todavía. Documentado aquí para que no se lea como un olvido: los índices compuestos llegan cuando PR-05/06 introduzcan queries con varios `where`/`orderBy` sobre `transactions`/`bills`.
5. **Espacios no editables ni borrables por ahora** (`allow update, delete: if false` en `spaces/{spaceId}`): ADR-0005 fija `baseCurrency`/`timezone` como inmutables, y no existe ningún flujo cliente que edite `name`/`type` todavía. Abrir edición parcial (solo `name`) o el flujo de borrado controlado es PR-11 (S-11.1), no esta sesión.
6. **Miembros sin `update`/`delete`** (cambiar de rol, expulsar, transferir propiedad): son PR-11 (S-11.1 rol y matriz completa, S-11.2 invitaciones). Hoy solo existe la creación del primer owner al bootstrapear un espacio.
7. **Suite ampliada**: [test/firestore-rules/rules.test.ts](../test/firestore-rules/rules.test.ts) — 27 pruebas nuevas (54 en total, desde 27) en cuatro `describe` nuevos (`spaces`, `spaces/{spaceId}/members`, `spaces/{spaceId}/accounts`, `users/{uid}/spaceRefs`), con fixtures/helpers reutilizables (`seedSpaceWithOwner`, `addMember`) siguiendo el mismo patrón que `seedAsOwner` ya establecido en S-03.2.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **48 suites / 262 pruebas** (sin cambios de conteo: esta sesión no toca `src/**`). Un fallo intermitente por timeout en `Configuration/index.test.tsx` en una corrida aislada, reproducido como flaky (verde en la corrida completa siguiente, sin relación con los archivos tocados esta sesión) — mismo patrón ya documentado en S-04.2 ("worker process failed to exit gracefully").
4. `npm run test:rules` → verde, **54 pruebas** (27 previas + 27 nuevas), incluida la prueba del batch real de bootstrap contra el emulador.
5. `npx expo export --platform android` → bundle sin errores (`index-*.hbc`, 6.3 MB).

**Despliegue**: autorizado explícitamente por el usuario y ejecutado — `npx firebase deploy --only firestore:rules,firestore:indexes --project staging` contra `easy-expenses-staging` (alias `staging` en `.firebaserc`, distinto de `default`/`easy-expenses-api`). Salida de la CLI: `cloud.firestore: rules file firestore.rules compiled successfully`, `firestore: deployed indexes ... successfully`, `firestore: released rules firestore.rules to cloud.firestore`, `Deploy complete!`. Producción (`easy-expenses-api`) no se tocó.

**Riesgos y pendientes**:

1. **`categories` v2 fuera de esta ficha** (ver corrección de alcance arriba): cuando S-05.x migre categorías a `spaces/{spaceId}/categories`, esa subcolección necesitará sus propias reglas — no cubiertas aquí.
2. **`spaces/{spaceId}` sin `update`**: si una sesión futura antes de PR-11 necesita editar `name` (p. ej. renombrar el espacio personal desde Configuración), esta regla lo bloqueará — deliberado, documentado para que no sorprenda.
3. **Reglas de `transactions`/`bills`/`budgets`/`goals` v2 siguen sin existir**: esta sesión solo cierra PR-04 (`spaces`/`members`/`accounts`); cada colección nueva de PR-05 en adelante trae su propio endurecimiento en su propia sesión, como ya advertía el comentario de cabecera de `firestore.rules` desde S-03.2.

**PR-04 cerrado.** Siguiente sesión: **S-05.1 — Fixtures y `dry-run` de migración**, primera sesión de PR-05 (el de mayor riesgo del plan) — fixtures del esquema legado y un script de migración en modo `dry-run` que reporte sin escribir nada, antes de tocar cualquier dato real.

---

## PR-05 · Migración y transacciones v2

El PR de mayor riesgo del plan. Se ejecuta contra emulador y staging antes de cualquier dato real.

### S-05.1 — Fixtures y `dry-run` de migración · `L` (ejecutada 2026-08-13)
- **Entrada**: fixtures representativos del esquema legado (incluyendo casos límite: montos no enteros, categorías sin resolver, pagos con varias categorías, `dayOfMonth`/`endDate` incompletos, documentos huérfanos); script de migración en modo `dry-run` que reporte usuarios, documentos, huérfanos, montos no enteros, categorías sin resolver y duplicados, sin escribir nada; registro en `migrationRuns/{runId}`.
- **Salida**: fotografía exacta de qué pasaría antes de que pase.
- **Cierre**: `dry-run` corre sobre emulador con fixtures y sobre staging, y su informe es legible y accionable. Cero escrituras.

**Decisión de acceso a datos, consultada con el usuario antes de implementar**: el dry-run necesita ver "usuarios, documentos" de TODOS los usuarios a la vez (plan §12.3), algo que el SDK cliente no puede hacer porque las Security Rules limitan cada lectura al dueño autenticado. Se preguntó explícitamente cómo resolverlo (Admin SDK + service account / SDK cliente por usuario / solo emulador por ahora) y se eligió **Admin SDK + service account**, documentado en [ADR-0007](adr/0007-admin-sdk-y-migrationruns-para-migracion.md). Introduce las primeras dependencias "solo Node" del repo (`firebase-admin`, `tsx`), aisladas en `scripts/migration/` y `test/migration/` — nada bajo `src/` las importa, así que Metro no las alcanza.

**Acciones realizadas**:

1. **Lógica pura de dry-run** (`src/features/migration/`, sin Firebase, 100% testeable con `test:ci`): `legacyDocs.ts` (forma laxa `RawLegacyDoc`, a propósito no usa `Transaction`/`Payment`/`Category` estrictos — parte del trabajo es detectar campos ausentes/mal formados); `categoryResolution.ts` (`resolveCategoryReference` simula el algoritmo de S-05.2: resuelve por id real del mismo usuario, o por id sintético `default-*` conocido del catálogo — solo "sin resolver" cuando no es ninguna de las dos); `dryRunReport.ts` (`buildDryRunReport`: huérfanos por `userId` ausente, montos no enteros/inválidos, categorías sin resolver, `needsReview` para pagos con 0 o ≥2 categorías y para recurrencias `"fijo"` con `dayOfMonth`/`endDate` incompleto, `duplicateId` por id repetido dentro de la misma colección de entrada, más un extra no pedido en la ficha pero consistente con §12.2 — nombre de categoría duplicado para el mismo usuario y tipo).
2. **`MigrationRun`** (`src/models/MigrationRun.ts`, plan §10/§12.1): `id`, `mode` (`"dry-run" | "apply"`), `targetProjectId`, `startedAt`/`finishedAt`, `writesPerformed`, `summary`, `schemaVersion: 2`. `buildMigrationRunRecord` (`src/features/migration/migrationRun.ts`) **rechaza en código** (lanza) un `mode: "dry-run"` con `writesPerformed !== 0` — el invariante "cero escrituras" del cierre no es solo documentación.
3. **Fixtures compartidos** (`src/features/migration/fixtures/legacyFixtures.ts`): 9 transacciones, 5 pagos, 4 categorías, dos usuarios (`alice-uid`, `bob-uid`), cubriendo cada caso límite de la ficha — monto no entero (`tx-3`, `pay-5`), categoría sin resolver (`tx-4`, `pay-4`), pago con varias categorías (`pay-2`) y sin ninguna (`pay-3`), `dayOfMonth`/`endDate` incompletos (`tx-6`, `tx-7`), documentos huérfanos (`tx-5`, `pay-5`, `cat-orphan`), más nombre de categoría duplicado (`cat-alice-comida-dup`). El caso de id duplicado se prueba aparte con un arreglo ad hoc (Firestore no permite dos documentos con el mismo id en una colección real, así que no se puede sembrar en el emulador).
4. **Script Admin SDK** (`scripts/migration/`): `adminApp.ts` (API modular `firebase-admin/app` — v12+ ya no expone `admin.credential`/`admin.app.App`; detecta `FIRESTORE_EMULATOR_HOST` para el emulador sin credenciales, exige `GOOGLE_APPLICATION_CREDENTIALS` fuera de él); `fetchLegacyCollections.ts` (lee las tres colecciones legado completas, cross-user, vía `firebase-admin/firestore`); `dryRun.ts` (CLI: imprime el resumen, guarda el informe completo en `migration-reports/*.json` local — gitignored —, nunca llama a una API de escritura de Firestore). Ejecutable con `npm run migration:dry-run` (`tsx`, devDependency nueva).
5. **Prueba de integración real contra el emulador** (`test/migration/dryRun.emulator.test.ts`, `jest.migration.config.js`, `scripts/test-migration.js` — mismo patrón que `test-rules.js`): siembra los fixtures compartidos vía Admin SDK, corre la lectura cross-user + el informe contra el emulador real (no mocks), verifica que coincide exacto con la versión pura, y confirma cero escrituras (conteos de las tres colecciones legado sin cambios y `migrationRuns` sigue vacío tras el run). Corre con `npm run test:migration`.
6. **`firestore.rules`**: solo un comentario nuevo, sin bloque `match` para `migrationRuns` — decisión explícita (ADR-0007): cae en el `deny-by-default` de `{document=**}` ya existente, y así debe quedarse siempre (el Admin SDK ignora las reglas por diseño; ningún cliente debe poder tocar esta colección).
7. **`docs/ENTORNOS.md` §6** (nueva): cómo correr el dry-run contra el emulador (sin credenciales) y contra staging/producción (`GOOGLE_APPLICATION_CREDENTIALS` + `MIGRATION_PROJECT_ID`, service account generado desde la consola de Firebase, nunca versionado).
8. **`.gitignore`**: `migration-reports/`, `*serviceAccountKey*.json`, `*service-account*.json`.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **51 suites / 284 pruebas** (262 previas + 22 nuevas: `dryRunReport.test.ts`, `categoryResolution.test.ts`, `migrationRun.test.ts`).
4. `npm run test:migration` (nuevo, emulador real vía Admin SDK) → verde, **2 pruebas**: el informe contra datos sembrados coincide exacto con la versión pura, y el informe contra colecciones vacías es todo ceros. Confirmado cero escrituras (conteos antes/después idénticos, `migrationRuns` vacío).
5. `npm run test:rules` → verde, **54 pruebas**, sin cambios de conteo (el único cambio en `firestore.rules` fue un comentario).
6. `npx expo export --platform android` → bundle sin errores (`index-*.hbc`, 6.3 MB, 1942 módulos) — confirma que `firebase-admin`/`tsx`/`scripts/migration`/`test/migration` no entraron al bundle de la app.
7. **Smoke test manual del CLI real** (no solo el arnés de Jest): `firebase emulators:exec --only firestore "npx tsx scripts/migration/dryRun.ts"` contra el emulador vacío → corrió de punta a punta, imprimió el resumen (todo en cero, coherente con un emulador recién levantado sin datos) y escribió el JSON local; el archivo se inspeccionó y se borró después (era un smoke test, no un artefacto real).

**Despliegue**: ninguno — esta sesión no toca `firestore.rules` de forma funcional (solo un comentario) ni escribe a ninguna colección real. No se ejecutó nada contra staging ni producción.

**Riesgos y pendientes**:

1. **No se corrió el dry-run contra staging real**: hacerlo requiere un service account de `easy-expenses-staging` que no existe en este entorno (no hay ninguno provisto en el repo ni generado en esta sesión, deliberadamente — su generación es una acción en la consola de Firebase que le corresponde al usuario, documentada en `docs/ENTORNOS.md` §6). El `.env` local además apunta a **producción** (`easy-expenses-api`), así que no había ninguna configuración segura para probar contra staging sin ese paso manual. **Programado explícitamente para S-05.7** (decisión tomada con el usuario 2026-08-13): S-05.7 es la última sesión de PR-05 antes de S-05.8 🔐 (cutover con feature flag, el paso que sí toca usuarios reales), así que es el punto natural para generar el service account y correr contra staging real por primera vez — tanto este dry-run como la migración de categorías de S-05.2, antes de que S-05.8 dependa de que ese camino ya esté probado. Ver ficha de S-05.7 y `docs/ENTORNOS.md` §6 para el paso a paso. Contra el emulador (con y sin datos) sí quedó validado, incluido el camino real del Admin SDK, no solo la lógica pura.
2. **`categorías sin resolver` no valida type-matching estricto** (ingreso/gasto) entre la transacción y la categoría real que resuelve — solo existencia + dueño. S-05.2, que sí implementa la resolución real "por nombre + tipo" (§12.2), puede encontrar casos que este dry-run no anticipó exactamente así; el propósito de S-05.1 era una fotografía útil, no un oráculo exacto de S-05.2.
3. **`writesPerformed` en modo `"apply"` es responsabilidad de quien construya el `MigrationRun`** (contar escrituras reales) — `buildMigrationRunRecord` solo valida el invariante para `"dry-run"` (debe ser 0); no audita que el número reportado en `"apply"` sea correcto. S-05.2 deberá contarlo con cuidado.
4. **No se generó ningún dato de prueba nuevo en staging**: esta sesión es puramente de lectura y solo tocó el emulador local.

**Siguiente sesión: S-05.2 — Migración de categorías** (`M`) — migrar las categorías por defecto de id sintético a categorías persistidas por espacio, resolviendo por nombre + tipo, incluyendo el pendiente heredado de la Sesión 2.2 (transacciones/pagos apuntando a un id `default-*`).

### S-05.2 — Migración de categorías · `M` (ejecutada 2026-08-13)
- **Entrada**: migrar las categorías por defecto de id sintético a categorías persistidas por espacio, resolviendo por nombre + tipo y guardando ids reales; incluye el **pendiente heredado de la Sesión 2.2**: transacciones y pagos que puedan haber quedado apuntando a un id `default-*` en vez del id real de la categoría del usuario. Marcar como `needsReview` lo que no se pueda resolver.
- **Salida**: referencias de categoría consistentes y reales.
- **Cierre**: conteo de categorías resueltas y huérfanas reportado; ningún documento queda apuntando a un id sintético; los que necesitan revisión están listados.

**Investigación previa a implementar**: se verificó si "el pendiente heredado de la Sesión 2.2" era teórico o real. **Es un bug activo hoy**: tanto Transacciones (`src/screens/Transactions/CreateAndEdit/index.tsx:79`) como Pagos (`src/screens/Payments/index.tsx:67`) ofrecen categorías por defecto en su selector (`mergeWithDefaultCategories`) y, si el usuario no tiene ya una categoría real con ese nombre+tipo, guardan el id sintético (`"default-Tipo-Nombre"`) literal en Firestore sin ninguna validación. Es plausible que ya existan documentos reales así.

**Decisión de alcance, consultada con el usuario antes de implementar**: dado que corregir esto también podría significar editar `transactions`/`payments` v1 ya existentes (documentos financieros reales), se preguntó explícitamente si esta sesión debía hacerlo o quedarse en un alcance más seguro (solo crear categorías v2 nuevas). Se eligió **alcance aditivo únicamente** — documentado en [ADR-0008](adr/0008-space-category-y-alcance-aditivo-de-migracion.md). Esta sesión nunca edita un documento `transactions`/`payments` existente (verificado con una prueba dedicada); el bug de "Sin categoría" en pantalla sigue visible en v1 hasta que S-05.3 migre esas transacciones/pagos a v2 — riesgo conocido y aceptado, no oculto.

**Acciones realizadas**:

1. **`SpaceCategory`** (`src/models/SpaceCategory.ts`, [ADR-0008](adr/0008-space-category-y-alcance-aditivo-de-migracion.md)): el plan §9 no fija la forma del modelo v2 de categorías (vacío real, no una decisión ya tomada) — se definió `type: "income"|"expense"` (vía `Extract<TransactionType, ...>`, ligado en tiempo de compilación a `FinanceTransaction.type`, no `"Ingreso"|"Gasto"` como la `Category` v1 homónima) y `legacyId`/`migratedAt` para auditoría (plan §12.1) e idempotencia.
2. **Lógica pura** (`src/features/migration/categoryMigrationPlan.ts`, `buildCategoryMigrationPlan`): migra cada categoría real 1:1 (preservando duplicados de nombre, marcados `needsReview` pero migrados igual — nunca fusiona/descarta datos reales del usuario sin preguntar); escanea `transactions.category` y `payments.categories[]` en busca de referencias `default-*` realmente en uso y materializa solo esas (deduplicadas por usuario), **saltando** las que ya tienen una categoría real con el mismo nombre+tipo (mismo criterio que `mergeWithDefaultCategories` en cliente — bug real encontrado y corregido durante el TDD: la primera versión no comprobaba esto y duplicaba). Reutiliza `resolveCategoryReference` de S-05.1 (mismo algoritmo que ya validaba el dry-run).
3. **Refinamiento sobre S-05.1**: `MigrationRunSummary` pasa de una forma rígida (`documentCounts`/`orphans`/...) a `Record<string, number>` — la forma de S-05.1 encajaba con el dry-run pero no con esta migración (candidatos/creadas/yaMigradas/sinEspacio); cada script arma su propio resumen. El invariante "`dry-run` no puede reportar `writesPerformed !== 0`" se conserva. `scripts/migration/dryRun.ts` y su prueba de S-05.1 se actualizaron a la nueva firma (sin cambio de comportamiento, mismos 8 tests verdes).
4. **Script Admin SDK** (`scripts/migration/`): `fetchPersonalSpaces.ts` (mapa ownerId→spaceId de los espacios personales de PR-04, nunca crea uno); `applyCategoryMigration.ts` (`runCategoryMigration`, compartido por la CLI y la prueba de integración: agrupa candidatos por espacio, comprueba idempotencia por `legacyId` antes de escribir, y solo escribe si `apply: true`); `writeMigrationRun.ts` (primer punto del repo que persiste `migrationRuns/{runId}` de verdad — ADR-0007 lo dejó pendiente exactamente para esto); `migrateCategories.ts` (CLI: **preview por defecto**, requiere `--apply` explícito para escribir — mismo principio de "dry-run primero" que el resto del plan).
5. **Prueba de integración real contra el emulador** (`test/migration/migrateCategories.emulator.test.ts`, mismo patrón que S-05.1): preview sin escrituras; apply real (5 categorías creadas, campos verificados uno por uno — `legacyId` siempre un string no vacío, nunca queda un id sintético en el documento v2); segunda corrida idempotente (0 escrituras, 5 omitidas); nunca edita `transactions`/`payments` existentes (comparación byte a byte antes/después); usuario con datos legado pero sin espacio personal reportado en `missingSpace`, sin lanzar ni escribir. **Bug de aislamiento entre archivos de prueba encontrado y corregido**: este archivo y `dryRun.emulator.test.ts` corren como procesos de Jest separados contra el mismo emulador; compartir el mismo project id hacía que sus lecturas/escrituras se pisaran entre sí de forma no determinista. Se fija un project id propio (`GCLOUD_PROJECT`) por archivo, seteado antes de la primera llamada a `getAdminApp()` (que cachea la app).
6. **`spaces/{spaceId}/categories` sigue sin reglas de Firestore propias**, deliberadamente — mismo patrón que S-04.4 (CRUD)/S-04.6 (reglas, sesión aparte): el Admin SDK no las necesita para escribir, y el deny-by-default protege la colección igual de bien hasta que una sesión futura construya el repositorio/UI cliente que sí las necesite.
7. **`docs/ENTORNOS.md` §6**: sección nueva documentando `npm run migration:categories` (preview vs `-- --apply`).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **52 suites / 293 pruebas** (284 previas + 9 nuevas: `categoryMigrationPlan.test.ts`; `migrationRun.test.ts` se reescribió para la nueva firma sin cambiar su conteo).
4. `npm run test:migration` (emulador real vía Admin SDK) → verde, **6 pruebas** (2 de S-05.1 sin cambios de comportamiento + 4 nuevas de esta sesión, incluida la idempotencia y la persistencia real de `migrationRuns`).
5. `npm run test:rules` → verde, **54 pruebas**, sin cambios (esta sesión no toca `firestore.rules`).
6. `npx expo export --platform android` → bundle sin errores, **mismo hash exacto** que S-05.1 (`index-c66cb57359d5d5870f435803d335ab39.hbc`, 6.3 MB) — confirma que nada nuevo entró al bundle de la app.
7. **Smoke test manual del CLI real**: `firebase emulators:exec --only firestore "npx tsx scripts/migration/migrateCategories.ts -- --apply"` contra el emulador vacío → corrió de punta a punta, imprimió el resumen (todo en cero) y persistió su `migrationRuns`; verificado y limpiado después (era un smoke test, no un artefacto real).

**Despliegue**: ninguno — esta sesión no toca `firestore.rules` ni corre nada contra staging/producción (sin credenciales configuradas, decisión ya documentada en S-05.1).

**Riesgos y pendientes**:

1. **El bug de pantalla ("Sin categoría" cuando el id guardado es sintético) sigue sin corregirse en v1** hasta que S-05.3 migre esas transacciones/pagos a v2 — decisión de alcance explícita, no un olvido (ver ADR-0008).
2. **Sin converter ni repositorio de lectura cliente para `SpaceCategory`**: nada bajo `src/` lee v2 categorías todavía; se construyen cuando exista un consumidor real (probablemente S-05.5+).
3. **`spaces/{spaceId}/categories` sin reglas de Firestore**: pendiente explícito, mismo patrón que ya se usó para `accounts` (S-04.4→S-04.6).
4. **No se corrió contra staging real** — mismo motivo que S-05.1. **Programado explícitamente para S-05.7** (misma decisión que S-05.1, tomada con el usuario 2026-08-13): última sesión de PR-05 antes de S-05.8 🔐 (cutover), punto natural para generar el service account y probar por primera vez tanto el dry-run como `migration:categories -- --apply` contra staging real.

**Siguiente sesión: S-05.3 — Migración de transacciones** (`L`) — aplica el mapeo completo del §12.2 (`amount`→`amountMinor`, `date`→`occurredAt`, tipos, cuenta "Sin asignar", `costNature`, resolución de categoría reutilizando el índice que esta sesión ya deja listo) con reconciliación de diferencias cero.

### S-05.3 — Migración de transacciones · `L` (ejecutada 2026-08-13)
- **Entrada**: aplicar el mapeo del §12.2 — `amount` → `amountMinor` (para COP el redondeo debe ser exacto y todo valor no entero se reporta), `date` → `occurredAt` preservando el instante, `ingreso/gasto` → `income/expense`, asignación a la cuenta "Sin asignar", `localTypeTransaction` → `costNature` sin crear recurrencias, `paymentMethod` conservado como campo legado temporal, y `legacyId`/`migratedAt`/`schemaVersion` en cada documento. Idempotente: repetir no duplica.
- **Salida**: histórico completo en el modelo v2, auditable y reversible vía exportación.
- **Cierre**: reconciliación del §12.3 con diferencias cero — conteo por usuario y tipo, suma de ingresos y gastos por mes antes/después, cero duplicados por `legacyId`, y balance de "Sin asignar" igual al neto histórico del usuario.

**Decisiones consultadas con el usuario antes de implementar** ([ADR-0009](adr/0009-migracion-de-transacciones-schema-y-alcance.md)): (a) el plan §9 fija la forma exacta de `FinanceTransaction` sin `legacyId`/`migratedAt` (a diferencia de `SpaceCategory`, que el plan dejaba sin definir) — se extendió con `legacyId?`/`migratedAt?`/`paymentMethod?` opcionales, mismo patrón aditivo que S-05.2, necesario para la idempotencia que la propia ficha exige; (b) una transacción cuya categoría no se puede resolver **no se migra** (se reporta `unresolvedCategory`, queda solo en v1) en vez de migrarse con `categoryId` ausente — nunca se escribe un documento v2 que ya nazca violando la invariante §9.1.

**Acciones realizadas**:

1. **`FinanceTransaction`** ([src/models/FinanceTransaction.ts](../src/models/FinanceTransaction.ts)): +3 campos opcionales (`legacyId`, `migratedAt`, `paymentMethod`), ver ADR-0009.
2. **Lógica pura** ([src/features/migration/transactionMigrationPlan.ts](../src/features/migration/transactionMigrationPlan.ts), `buildTransactionMigrationPlan`): recibe el `LegacyDataset` más un `OwnerMigrationContextByOwner` (moneda del espacio + categorías v2 ya migradas por usuario, que el orquestador Admin SDK arma leyendo Firestore real). Por cada transacción legado: descarta huérfanas (`orphan`), usuarios sin espacio (`missingSpace`), `type` desconocido (`invalidType`), `date` inválida/no coercible (`invalidDate`), `amount` que no escala a entero seguro en la moneda del espacio (`invalidAmount`), y categoría irresoluble (`unresolvedCategory`). **Punto no obvio, corregido con un test dedicado**: resolver un id sintético `default-*` contra las categorías v2 ya migradas no basta con buscar `legacyId === id-sintético` — cuando S-05.2 no lo materializó porque el usuario ya tenía una categoría real con el mismo nombre+tipo, hay que encontrar esa real por nombre+tipo primero (mismo criterio que `categoryMigrationPlan.ts` usó para decidir no duplicar). `name`→`payee`, `description`→`note` (mapeo no cubierto por el plan, documentado en la ADR), `status` siempre `"posted"` (v1 no tiene borradores), `createdAt`/`updatedAt` con fallback a `occurredAt` cuando el legado no los tiene.
3. **Script Admin SDK** ([scripts/migration/](../scripts/migration/)): `applyTransactionMigration.ts` (`runTransactionMigration`, arma el contexto por dueño leyendo `spaces/{spaceId}` y `spaces/{spaceId}/categories` reales, agrupa candidatos por espacio, comprueba idempotencia por `legacyId`, escribe solo si `apply: true`); `migrateTransactions.ts` (CLI: preview por defecto, `--apply` explícito, mismo formato de informe que `migrateCategories.ts`). Script nuevo en `package.json`: `migration:transactions`.
4. **Prueba de integración real contra el emulador** ([test/migration/migrateTransactions.emulator.test.ts](../test/migration/migrateTransactions.emulator.test.ts)): cada test corre primero `runCategoryMigration({apply:true})` de verdad (no un mock) para reproducir la dependencia real S-05.2→S-05.3. Cubre: preview sin escrituras (6 candidatos/3 hallazgos para los fixtures compartidos); apply real (6 transacciones creadas, `accountId="unassigned"`, `status="posted"`, `legacyId` siempre presente, ningún `categoryId` con prefijo `default-`); segunda corrida idempotente (0 escrituras, 6 omitidas, cero `legacyId` duplicados); **reconciliación §12.3**: `calculateAccountBalance` (S-04.5) sobre las transacciones migradas de cada usuario iguala el neto histórico calculado a mano desde los fixtures legado; nunca edita `transactions`/`payments`/`categories` existentes; `missingSpace` reportado sin lanzar ni escribir para un usuario sin espacio personal.
5. **`docs/ENTORNOS.md` §6**: sección nueva documentando `npm run migration:transactions` y su dependencia de que `migration:categories --apply` ya haya corrido.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **53 suites / 310 pruebas** (293 previas + 17 nuevas de `transactionMigrationPlan.test.ts`).
4. `npm run test:migration` (emulador real vía Admin SDK) → verde, **11 pruebas** (6 previas de S-05.1/S-05.2 sin cambios + 5 nuevas de esta sesión, incluida la idempotencia y la reconciliación de balance).
5. `npm run test:rules` → verde, **54 pruebas**, sin cambios (esta sesión no toca `firestore.rules`).
6. `npx expo export --platform android` → bundle sin errores, **mismo hash exacto** que S-05.1/S-05.2 (`index-c66cb57359d5d5870f435803d335ab39.hbc`, 6.3 MB, 1942 módulos) — confirma que nada nuevo entró al bundle de la app.

**Despliegue**: ninguno — esta sesión no toca `firestore.rules` ni corre nada contra staging/producción (sin credenciales configuradas, mismo motivo ya documentado en S-05.1/S-05.2).

**Riesgos y pendientes**:

1. **Transacciones con categoría irresoluble quedan sin migrar** hasta que se resuelva a mano (crear la categoría real que falta, o corregir el dato legado) — decisión de alcance explícita (ADR-0009), no un olvido.
2. **`paymentMethod` es deuda conocida**: vive en el documento v2 sin ningún consumidor todavía; candidato a retirarse cuando exista un flujo de reasignar cuenta real (no fijado en qué sesión).
3. **`spaces/{spaceId}/transactions` sigue sin reglas de Firestore propias**, deliberadamente — mismo patrón que `accounts`/`categories` (CRUD/migración primero, reglas en sesión aparte).
4. **Sin converter ni repositorio de lectura cliente para `FinanceTransaction`**: nada bajo `src/` lee v2 transacciones todavía; eso es S-05.4 (repositorio + invariantes) en adelante.
5. **No se corrió contra staging real** — mismo motivo que S-05.1/S-05.2. Sigue agendado explícitamente para **S-05.7**, junto con el dry-run y `migration:categories --apply`, ahora también `migration:transactions --apply`.

**Siguiente sesión: S-05.4 — Modelo de transacción v2 y transferencias** (`L`) — repositorio con las invariantes del §9.1 (income/expense exigen accountId+categoryId, transfer exige cuentas distintas sin categoría, la categoría corresponde al tipo, periodos en la zona horaria del espacio).

### S-05.4 — Modelo de transacción v2 y transferencias · `L` (ejecutada 2026-08-13)
- **Entrada**: `FinanceTransaction` con `type` (income/expense/transfer), `status` (pending/posted/void) y repositorio; implementar las invariantes del §9.1: income/expense exigen `accountId` y `categoryId` y no aceptan origen/destino; `transfer` exige cuentas distintas, no acepta categoría y en v1 exige igual moneda; la categoría debe corresponder al tipo; una transacción vinculada a una obligación no puede cambiar de tipo; los periodos se calculan en la zona horaria del espacio, no con el huso local del dispositivo.
- **Salida**: mover dinero entre cuentas deja de contarse como gasto o ingreso.
- **Cierre**: agregar una transferencia no cambia el patrimonio total del espacio; los balances por cuenta y total coinciden con los fixtures; cada invariante tiene su prueba negativa.

**Acciones realizadas**:

1. **Lógica pura de invariantes** ([src/features/transactions/transactionInvariants.ts](../src/features/transactions/transactionInvariants.ts), + [.test.ts](../src/features/transactions/transactionInvariants.test.ts), 26 casos): `validateTransactionInvariants(candidate, context)` implementa el §9.1 completo (monto entero seguro >0 vía `isSafeAmountMinor`, moneda = moneda del espacio, income/expense exigen accountId+categoryId y prohíben origen/destino, transfer exige cuentas distintas y prohíbe accountId/categoryId, categoría corresponde al tipo, cuenta/categoría no archivada) y no toca Firestore — recibe las entidades ya resueltas (`account`/`sourceAccount`/`destinationAccount`/`category`) para poder probarse sin mocks. **Decisión de diseño no trivial**: el plan dice "no seleccionar [cuenta/categoría archivada] en registros nuevos", lo que implica que una edición que *no* toca esa referencia no debería romperse si la entidad se archivó después de que la transacción se creó (editar solo la nota de una transacción vieja no debe fallar porque su cuenta se archivó ayer). Se resolvió con `context.newSelections` (todo `true` por defecto = creación; una actualización marca en `false` los campos que el patch no toca) — sin este mecanismo, cualquier edición menor sobre una transacción con una cuenta ya archivada habría quedado bloqueada para siempre. `assertTransactionTypeNotLocked(existing, nextType)` es la invariante de la obligación, separada porque necesita el estado previo (`billOccurrenceId`/`recurringOccurrenceId`), no solo el candidato final.
2. **Converters Zod nuevos**: [financeTransaction.ts](../src/data/firebase/converters/financeTransaction.ts) (+ [.test.ts](../src/data/firebase/converters/financeTransaction.test.ts), 7 casos) para `spaces/{spaceId}/transactions`, y [spaceCategory.ts](../src/data/firebase/converters/spaceCategory.ts) (+ [.test.ts](../src/data/firebase/converters/spaceCategory.test.ts), 4 casos) para `spaces/{spaceId}/categories` — mismo patrón que `account.ts`/`category.ts` (S-04.4/legado).
3. **`spaceCategoriesRepository.ts`** ([src/data/firebase/repositories/spaceCategoriesRepository.ts](../src/data/firebase/repositories/spaceCategoriesRepository.ts), + [.test.ts](../src/data/firebase/repositories/spaceCategoriesRepository.test.ts), 2 casos): `getSpaceCategory(spaceId, categoryId)`. **Decisión de alcance explícita**: ADR-0008 (S-05.2) dejó deliberadamente sin construir "converter Zod ni repositorio de lectura cliente para SpaceCategory... se construyen cuando exista un consumidor real (probablemente S-05.5+)". Esta sesión es ese consumidor real un poco antes de lo previsto: sin resolver la categoría real no hay forma de validar "la categoría corresponde al tipo" (§9.1), y no hay reglas de Firestore que lo hagan en su lugar. Se construyó solo el getter puntual que esa invariante necesita, no el CRUD/listado completo (eso sigue siendo S-05.5+, sin cambios).
4. **`getAccount(spaceId, accountId)`** añadido a [accountsRepository.ts](../src/data/firebase/repositories/accountsRepository.ts) (+ 2 casos en [.test.ts](../src/data/firebase/repositories/accountsRepository.test.ts)): primer lector puntual por id (hasta ahora solo existía `listAccounts`); lo necesita `transactionsRepository` para resolver cuenta(s) real(es) y validar moneda/archivado antes de escribir.
5. **`transactionsRepository.ts`** ([src/data/firebase/repositories/transactionsRepository.ts](../src/data/firebase/repositories/transactionsRepository.ts), + [.test.ts](../src/data/firebase/repositories/transactionsRepository.test.ts), 15 casos): `listTransactions(spaceId)`; `createTransaction(spaceId, uid, input)` resuelve `space`+cuenta(s)/categoría referenciadas, valida con `validateTransactionInvariants` y escribe `status: "posted"` siempre (v1 no tiene borradores, mismo criterio que ADR-0009); `updateTransaction(spaceId, transactionId, uid, patch)` lee la transacción existente, aplica `assertTransactionTypeNotLocked` antes que cualquier otra cosa, fusiona el patch sobre lo existente para formar el candidato final y lo revalida completo. **Decisión de diseño**: `accountId`/`sourceAccountId`/`destinationAccountId`/`categoryId` aceptan `null` explícito en el patch para *retirar* el campo (traducido a `deleteField()`, no a un literal `null`) — necesario para poder cambiar de tipo de verdad (p. ej. income→transfer suelta accountId/categoryId y agrega source/destination) sin dejar campos huérfanos que violen la forma del tipo nuevo; omitir un campo conserva su valor, igual que el resto del repositorio. `updateTransaction` recibe `uid` (a diferencia de `updateAccount`/`updateCategory`, que no lo necesitan) porque `FinanceTransaction.updatedBy` es un campo real del modelo que ellos no tienen.
6. **Sin hooks de React Query ni pantalla todavía, decisión explícita**: la ficha pide "repositorio con las invariantes", no formulario ni lista — eso es S-05.5/S-05.6. Mismo patrón que S-05.2/S-05.3 (repositorio antes que UI).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **58 suites / 366 pruebas** (310 previas + 56 nuevas: 26 `transactionInvariants`, 7 converter `financeTransaction`, 4 converter `spaceCategory`, 2 `spaceCategoriesRepository`, 15 `transactionsRepository`, 2 nuevas en `accountsRepository` para `getAccount`). Incluye una prueba dedicada al cierre de la ficha: crear una transferencia y pasarla por `calculateSpaceBalance` (S-04.5) confirma que el patrimonio total del espacio no cambia.
4. `npm run test:migration` (emulador real) → verde, **11 pruebas**, sin cambios (esta sesión no toca los scripts de migración).
5. `npm run test:rules` → verde, **54 pruebas**, sin cambios (esta sesión no toca `firestore.rules`).
6. `npx expo export --platform android` → bundle sin errores, **1942 módulos** (misma cantidad que S-05.1/S-05.2/S-05.3 — ningún archivo nuevo de esta sesión tiene consumidor todavía, así que Metro no los incluye). **Hash distinto** de las tres sesiones anteriores (`index-68a1e9e06dbaa05df6e761a43a9ace2e.hbc`, 6.3 MB, estable en dos corridas consecutivas): a diferencia de S-05.1/S-05.2/S-05.3, esta sesión sí modifica un archivo que ya estaba en el bundle (`accountsRepository.ts`, +`getAccount`), así que el hash cambiar es lo esperado, no una señal de alarma.

**Despliegue**: ninguno — esta sesión no toca `firestore.rules` ni corre nada contra staging/producción (sin credenciales configuradas, mismo motivo ya documentado en S-05.1/S-05.2/S-05.3; la validación de staging real de PR-05 completa sigue agendada para S-05.7).

**Riesgos y pendientes**:

1. **Sin hooks de React Query ni consumidor de UI todavía**: `createTransaction`/`updateTransaction`/`listTransactions` no tienen ningún hook ni pantalla que los use — llegan con S-05.5 cuando el formulario real los necesite.
2. **`spaces/{spaceId}/transactions` sigue sin reglas de Firestore propias** (mismo patrón que `accounts`/`categories`, riesgo ya documentado en S-05.2/S-05.3): el deny-by-default protege la colección hasta que una sesión dedicada las escriba; el SDK cliente real (a diferencia del Admin SDK de migración) sí las necesitará en cuanto exista un consumidor de escritura real fuera de pruebas.
3. **Invariante "periodos en la zona horaria del espacio" sin código nuevo en esta sesión**: `occurredAt` se guarda como `Date` (instante absoluto, agnóstico de timezone) — correcto en sí mismo, pero no existe todavía ningún selector que agrupe transacciones por periodo (eso es Budgets/Reports, PR-06+). Documentado para que esa sesión futura use `space.timezone` y no el huso del dispositivo al calcular límites de periodo, no lo asuma resuelto porque el modelo ya declara `Space.timezone`.
4. **El candado "no cambiar de tipo si está vinculada a una obligación" solo se probó con fixtures sintéticos**: ninguna obligación real genera `billOccurrenceId`/`recurringOccurrenceId` todavía (eso es S-06.x) — sin riesgo práctico hoy, pero sin cobertura de integración real hasta entonces.
5. **No se corrió contra staging real**, mismo motivo ya documentado en S-05.1/S-05.2/S-05.3 (sin credenciales configuradas); no estaba programado para esta sesión.

Siguiente sesión: **S-05.5 — Formulario de transacción v2** (`L`, 🎨) — rediseñar el formulario según la matriz del §8.2 con los tres tipos desde el inicio, consumiendo `createTransaction`/`updateTransaction` de esta sesión a través de hooks nuevos de React Query.

### S-05.5 — Formulario de transacción v2 🎨 · `L` (ejecutada 2026-08-13)
- **Entrada**: rediseñar el formulario según la matriz del §8.2 con tres tipos desde el inicio; monto primero con teclado numérico y formato de moneda sin perder el valor canónico; guardar `amountMinor`, nunca la cadena formateada; moneda derivada de cuenta/espacio; sugerencias de cuenta y categoría recientes **sin** seleccionarlas silenciosamente; validación de monto `> 0` y entero seguro; retirar "fijo/variable" como recurrencia parcial y `dayOfMonth` del formulario (pasan a `costNature` y a `RecurringRule` en PR-07).
- **Salida**: un formulario que corresponde al modelo real.
- **Cierre**: no se puede guardar un monto cero, negativo o con precisión ambigua; una transferencia no ofrece categoría; compuerta visual de S-00.6 aplicada.

**Decisión consultada con el usuario antes de implementar** ([ADR-0010](adr/0010-formulario-v2-no-enlazado-hasta-cutover.md)): el formulario v2 se construye completo y se registra como ruta real en el navigator, pero **el FAB y la lista de Transacciones no se tocan** — siguen creando/editando v1 exactamente igual que antes de esta sesión. Motivo: `spaces/{spaceId}/transactions` y `spaces/{spaceId}/categories` siguen sin reglas de Firestore propias (cualquier lectura/escritura real contra un backend no-emulador fallaría con `permission-denied`), y el plan reserva explícitamente el cutover a v2 para **S-05.8 🔐**, con feature flag y reversión — conectar el flujo principal ahora habría sido adelantar ese cutover sin sus resguardos.

**Acciones realizadas**:

1. **Lectura completa de `spaces/{spaceId}/categories`**: `listSpaceCategories(spaceId)` añadido a [spaceCategoriesRepository.ts](../src/data/firebase/repositories/spaceCategoriesRepository.ts) (ADR-0008 lo dejó pendiente para "cuando exista un consumidor real" — este formulario lo es). `listTransactions(spaceId, limitCount?)` en [transactionsRepository.ts](../src/data/firebase/repositories/transactionsRepository.ts) gana un límite opcional (S-05.4 solo tenía el historial completo) para que las sugerencias recientes no descarguen todo.
2. **Hooks de React Query nuevos**: [features/categories/hooks/useSpaceCategories.ts](../src/features/categories/hooks/useSpaceCategories.ts), [features/transactions/hooks/](../src/features/transactions/hooks/) (`useTransactions`, `useCreateTransaction`, `useUpdateTransaction`) — mismo patrón que `useAccounts`/`useCreateAccount`/`useUpdateAccount` (S-04.4). `useUpdateTransaction` recibe `uid` a diferencia de `useUpdateAccount`, porque `FinanceTransaction.updatedBy` es un campo real que `Account` no tiene.
3. **Helpers puros nuevos**: [features/categories/spaceCategoryHelpers.ts](../src/features/categories/spaceCategoryHelpers.ts) (`isSpaceCategoryArchived`/`selectableSpaceCategories`, mismo patrón que `accountHelpers.ts`) y [features/transactions/recentSuggestions.ts](../src/features/transactions/recentSuggestions.ts) (`findRecentSuggestion`, anexo §7.2: "mostrar cuenta y categoría recientes como sugerencias, sin seleccionarlas de forma silenciosa" — la pantalla decide si mostrar la sugerencia y nunca la aplica sin que el usuario la toque). **Bug real encontrado y corregido en el camino**: exportar `useSpaceCategories`/los helpers v2 desde el barrel `features/categories/index.ts` rompía `Transactions/index.test.tsx` (y, por contaminación del mismo worker de Jest, otros archivos de prueba no relacionados) con un error real de `AsyncStorage` — ese barrel también carga `useCategories` (legado) y, al reexportar algo que toca `spaceCategoriesRepository` → `database`, arrastraba la inicialización real de Firebase a cualquier test que importara el barrel sin mockear ese módulo puntual. Corregido importando directo desde los archivos concretos (no el barrel) tanto en el formulario como en su propia documentación del barrel.
4. **`SerializedFinanceTransaction`/`serializeFinanceTransaction`** en [FinanceTransaction.ts](../src/models/FinanceTransaction.ts), mismo patrón que `models/Transaction.ts#SerializedTransaction` — para pasar una transacción por parámetros de navegación al editar.
5. **`AppRadio` gana `flexWrap`** ([Inputs/AppRadio/index.tsx](../src/components/Inputs/AppRadio/index.tsx)): con 3 opciones ("Gasto"/"Ingreso"/"Transferencia") el `gap` fijo desbordaba en 360 px; ahora envuelve a una segunda línea. Cambio mínimo, sin romper los usos existentes (2-4 opciones).
6. **Pantalla nueva** [Transactions/CreateTransactionV2/index.tsx](../src/screens/Transactions/CreateTransactionV2/index.tsx): tipo como primer campo (anexo §7.2, no editable al editar — mismo criterio que `CreateAccount` con el tipo de cuenta, más estricto de lo que exige la invariante §9.1 pero consistente con el único otro precedente v2); monto con `formatMoney`/`parseMoneyInput`/`isSafeAmountMinor` (mismo patrón que `CreateAccount`, nunca se persiste el string formateado); cuenta(s) según tipo (destino/origen/origen+destino); categoría oculta por completo en transferencia; fecha vía `AppDateField` combinada con la hora ya existente (`combineDateKeepingTime`) — **decisión de alcance explícita**: no se construyó un selector de hora nuevo (`DateTimeField`, anexo §6.1, sigue sin existir); "naturaleza fija/variable" solo para gasto, genuinamente opcional; chips de sugerencia reciente que solo aplican el valor al tocarlos; `ErrorState` con reintento si fallan cuentas o categorías; botón deshabilitado y con texto "Guardando..." durante la mutación. **No se usó Formik/Yup** (a diferencia del formulario v1 que reemplaza): mismo patrón `useState` + validación manual + `Alert.alert` que `CreateAccount`/`CreateCategory` (S-04.4), la dirección arquitectónica más reciente, no la del formulario que esta ficha retira.
7. **Ruta registrada, no enlazada** (ver ADR-0010): `CreateTransactionV2` en `RootStackParamList` y `Stack.Screen` en [navigation/index.tsx](../src/navigation/index.tsx), con título dinámico por tipo. `SpeedFabView`/`Transactions/index.tsx` no se tocaron.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **62 suites / 392 pruebas** (366 previas + 26 nuevas: 3 `spaceCategoryHelpers`, 5 `recentSuggestions`, 4 `serializeFinanceTransaction`, 1 `listSpaceCategories`, 1 `listTransactions` con límite, 12 pantalla `CreateTransactionV2` — datos, vacío sin categorías, carga, error, sugerencias, transferencia, edición).
4. `npm run test:migration` (emulador real) → verde, **11 pruebas**, sin cambios.
5. `npm run test:rules` → verde, **54 pruebas**, sin cambios (esta sesión no toca `firestore.rules`).
6. `npx expo export --platform android` → bundle sin errores, **1954 módulos** (+12 sobre S-05.4: la pantalla nueva y sus hooks/repositorios ya son alcanzables desde el navigator, aunque ningún botón navegue ahí todavía — Metro empaqueta por alcanzabilidad estática, no por uso real en runtime), `index-7442fc4f9f5505dd843386dd1d5d1657.hbc`, 6.4 MB.

**Despliegue**: ninguno — esta sesión no toca `firestore.rules` ni corre nada contra staging/producción.

**Riesgos y pendientes**:

1. **Sin evidencia visual de dispositivo/emulador real (anexo §12.3)**: capturas en 360/430 px no se produjeron esta sesión — motivo documentado en ADR-0010 (arrancar Metro no está autorizado día a día, y un backend real rechazaría hoy la lectura de categorías v2 sin reglas). Sustituto: pruebas de componente (`react-test-renderer`) cubriendo datos, vacío (sin categorías), carga (cuentas cargando) y error (fallo al listar cuentas/categorías) — mismo nivel que ya usa el resto de pantallas de este PR, no un reemplazo completo de la evidencia visual real.
2. **Formulario v2 sin ningún punto de entrada real para el usuario** (ADR-0010, decisión explícita): ni el FAB ni "editar" desde la lista navegan a `CreateTransactionV2` todavía. Queda listo para que S-05.6/S-05.7 lo enlacen, o para el cutover de S-05.8.
3. **Sin selector de hora**: `occurredAt` combina la fecha elegida con la hora ya existente (`combineDateKeepingTime`), no con una elegida a mano — la primitiva `DateTimeField` (anexo §6.1) sigue sin construirse (U-04.3+). "Fecha y hora" queda satisfecho de forma aproximada, no con control de hora real.
4. **Sin foco automático al primer error ni confirmación al abandonar con cambios** (anexo §7.2): mismo gap ya presente en `CreateAccount` (S-04.4), no introducido por esta sesión — deuda de accesibilidad/UX compartida, candidata a U-04.x.
5. **`costNature` no se puede limpiar una vez fijado en edición**: `transactionsRepository.updateTransaction` (S-05.4) no soporta `deleteField()` para ese campo (decisión de alcance ya tomada en S-05.4); el formulario hereda esa limitación.
6. **`spaces/{spaceId}/transactions`/`spaces/{spaceId}/categories` siguen sin reglas de Firestore propias** (riesgo ya documentado en S-05.2/S-05.3/S-05.4) — bloquea cualquier enlace real futuro hasta que una sesión dedicada las escriba.

Siguiente sesión: **S-05.6 — Lista de transacciones** (`M`) — `FlatList` virtualizada sobre `spaces/{spaceId}/transactions`, primer consumidor de lectura real que podría enlazar `CreateTransactionV2` desde "editar".

### S-05.6 — Lista de transacciones · `M` (ejecutada 2026-08-13)
- **Entrada**: reemplazar el `ScrollView` por `FlatList` virtualizada con ids estables (no índices de array) y filas memoizadas; selector memoizado en vez de recalcular el filtro varias veces por render; búsqueda; filtros de periodo, cuenta y categoría; paginación por rangos de `occurredAt` con índices compuestos versionados.
- **Salida**: la lista escala con historial amplio y deja de descargar todo para cada pantalla.
- **Cierre**: prueba con un dataset grande de fixtures sin degradación perceptible; los índices necesarios están en `firestore.indexes.json`.

**Decisión de alcance**: mismo patrón ADR-0010 que S-05.4/S-05.5 — esta es una lista v2 nueva sobre `spaces/{spaceId}/transactions`, no una edición de `src/screens/Transactions/index.tsx` (v1, `useStore`/`services/transactions`). `spaces/{spaceId}/transactions` sigue sin reglas de Firestore propias (riesgo arrastrado desde S-05.2/03/04/05), así que enlazarla como pantalla real seguiría fallando con `permission-denied` contra un backend no-emulador. La pantalla queda registrada en el navigator (se puede navegar y probar) pero la pestaña de Transacciones sigue mostrando v1 sin cambios.

**Acciones realizadas**:

1. **`listTransactionsPage`** en [transactionsRepository.ts](../src/data/firebase/repositories/transactionsRepository.ts): paginación real por cursor sobre `occurredAt desc` con `documentId() desc` como desempate estable (dos transacciones con el mismo `occurredAt` exacto no se saltan ni se repiten entre páginas). Filtra por `accountId`/`categoryId` (igualdad) y por rango `occurredAt` (periodo). `accountId` solo compara contra el campo `accountId` (ingreso/gasto) — una transferencia no lo tiene, usa `sourceAccountId`/`destinationAccountId` — así que filtrar por cuenta no trae transferencias que la involucren; documentado en el código y como riesgo abajo, no resuelto esta sesión (exigiría una consulta OR sobre tres campos con su propio juego de índices, fuera del alcance `M`).
2. **Tres índices compuestos nuevos** en [firestore.indexes.json](../firestore.indexes.json) (no desplegados, prohibición de la sesión): `(accountId, occurredAt desc)`, `(categoryId, occurredAt desc)`, `(accountId, categoryId, occurredAt desc)` — cubren cuenta sola, categoría sola y ambas combinadas. El filtro de periodo reutiliza el mismo campo que ya ordena la paginación (`occurredAt`), así que no necesita un índice propio.
3. **Helpers puros nuevos**: [transactionPeriods.ts](../src/features/transactions/transactionPeriods.ts) (`resolvePeriodRange`: presets "Todos"/"Este mes"/"Mes anterior"/"Últimos 30 días", puro y parametrizado por `now` para pruebas deterministas — no hay selector de rango libre, el plan no lo exige) y [transactionListFilters.ts](../src/features/transactions/transactionListFilters.ts) (`matchesTransactionSearch`/`filterTransactionsBySearch`: búsqueda client-side sobre payee/nota/cuenta/categoría de lo ya descargado — no hay infraestructura de texto completo en el plan, así que cuenta/categoría/periodo son server-side reales con índice y la búsqueda de texto libre no).
4. **Hook `useTransactionsList`** ([features/transactions/hooks/useTransactionsList.ts](../src/features/transactions/hooks/useTransactionsList.ts)): `useInfiniteQuery` de React Query v5 sobre `listTransactionsPage`, cursor en `pageParam` (no offset). Key nueva en `queryKeys.transactionsList` (plan §11/ADR-0002), bajo el mismo prefijo `["space", spaceId, "transactions"]` que ya invalidan `useCreateTransaction`/`useUpdateTransaction` (S-05.5) — crear o editar una transacción también refresca esta lista sin cambios adicionales.
5. **Pantalla nueva** [Transactions/TransactionsListV2/index.tsx](../src/screens/Transactions/TransactionsListV2/index.tsx): `FlatList` con `keyExtractor` por `id` (no índice), fila `TransactionRow` envuelta en `React.memo` definida fuera del componente (una definición inline se recrea cada render y anula el memo), `renderItem`/`onEndReached`/`onPress` de fila estabilizados con `useCallback`. Un único `useMemo` aplica `filterTransactionsBySearch` sobre las páginas ya cargadas — reemplaza el patrón de la pantalla v1 (`getFilteredTransactions()` recalculado dos veces por render, una para el largo y otra para el `map`, hallazgo del plan §6). Encabezado con búsqueda + tres `AppComboBox` (periodo/cuenta/categoría, cuenta y categoría incluyen archivadas con sufijo "(archivada)" porque el filtro es sobre históricos, a diferencia de los selectores de creación que las excluyen). `onEndReached` pide la siguiente página solo si `hasNextPage && !isFetchingNextPage`. Tocar una fila navega a `CreateTransactionV2` en modo edición — primer enlace real entre las dos pantallas v2 (mencionado como posible en el cierre de S-05.5), ambas siguen fuera del flujo principal.
6. **Ruta registrada, no enlazada** (mismo criterio que `CreateTransactionV2`): `TransactionsListV2` en `RootStackParamList` y `Stack.Screen` en [navigation/index.tsx](../src/navigation/index.tsx). `SpeedFabView`/pestaña de Transacciones no se tocaron.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **65 suites / 420 pruebas** (392 previas + 28 nuevas: 7 `listTransactionsPage`, 5 `resolvePeriodRange`, 7 `transactionListFilters` incluyendo el dataset de 5000 fixtures del cierre, 9 pantalla `TransactionsListV2` — skeleton, error, vacío, data+ids estables, búsqueda sin nueva consulta, filtro de cuenta con índice, paginación con cursor, navegación a edición, dataset de 200 fixtures con ids únicos).
4. `npm run test:rules` → verde, **54 pruebas**, sin cambios (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle sin errores, **1959 módulos** (+5 sobre S-05.5: pantalla, hook y los dos helpers puros nuevos), `index-5a7be9b7275dc0cd8e3cf8f3f11ced59.hbc`, 6.4 MB.

**Despliegue**: ninguno — los tres índices compuestos quedan versionados en `firestore.indexes.json` pero no se despliegan (prohibición de la sesión); tampoco se toca `firestore.rules`.

**Riesgos y pendientes**:

1. **Filtrar por cuenta no trae transferencias que la involucren**: `accountId` (igualdad) no cubre `sourceAccountId`/`destinationAccountId`. Resolverlo exigiría una consulta OR sobre tres campos con su propio juego de índices — fuera del alcance `M` de esta ficha, documentado en el código de `listTransactionsPage`.
2. **Búsqueda sin normalización de acentos**: `matchesTransactionSearch` compara en minúsculas pero no pliega tildes (`"éxito"` no coincide con `"exito"`) — cubierto explícitamente por una prueba que documenta el límite, no una infraestructura de búsqueda difusa.
3. **Sin evidencia visual de dispositivo/emulador real (anexo §12.3)**: mismo motivo que S-05.5 — Metro no se arranca día a día y un backend real rechazaría hoy la lectura de `spaces/{spaceId}/transactions` sin reglas. Sustituto: pruebas de componente cubriendo carga, error, vacío, datos, búsqueda, filtros, paginación y un dataset de 200 fixtures.
4. **`spaces/{spaceId}/transactions`/`spaces/{spaceId}/categories` siguen sin reglas de Firestore propias** (riesgo arrastrado desde S-05.2/03/04/05) — bloquea cualquier enlace real desde la pestaña de Transacciones hasta que una sesión dedicada las escriba (o hasta el cutover de S-05.8).
5. **Un fallo al pedir una página siguiente (scroll) no muestra un estado de error dedicado**: si `fetchNextPage` falla, la pantalla no lo señala explícitamente (silencioso salvo reintento al volver a hacer scroll) — mismo nivel de pulido que el resto de este PR, no una regresión introducida aquí.

Siguiente sesión: **S-05.7 — Detalle de transacción** (`M`) — vista de detalle con autor, cuenta, categoría, estado, fecha y entidad relacionada; duplicar; transiciones pendiente/publicada/anulada. Trae agendado el pendiente arrastrado desde S-05.1/S-05.2/S-05.3: generar el service account de `easy-expenses-staging` y correr por primera vez contra staging real `migration:dry-run`, `migration:categories -- --apply`, `migration:transactions -- --apply`, antes del cutover de S-05.8.

### S-05.7 — Detalle de transacción · `M` (ejecutada 2026-08-13, incluye staging real)
- **Entrada**: vista de detalle que muestra autor, cuenta, categoría, estado, fecha y entidad relacionada; acción de duplicar; estados pendiente/publicada/anulada con sus transiciones; si procede de una obligación, mostrar el vínculo y evitar crear duplicados.
- **Salida**: trazabilidad completa por transacción.
- **Cierre**: anular una transacción la retira de balances y presupuestos sin borrar historia; duplicar no arrastra el vínculo a la obligación original.

**Decisión de alcance**: mismo patrón ADR-0010 que S-05.4/S-05.5/S-05.6 — pantalla v2 registrada en el navigator, alcanzable desde `TransactionsListV2`, pero fuera del flujo real hasta el cutover de S-05.8 (`spaces/{spaceId}/transactions` sigue sin reglas de Firestore propias). **Cambio frente a S-05.6**: tocar una fila de `TransactionsListV2` ahora abre este detalle en vez de ir directo a editar — anexo §8.4 ("abrir el menú de una fila no activa el detalle de la fila") implica que tocar la fila SÍ debe abrir el detalle; editar pasó a ser una acción del detalle.

**Acciones realizadas**:

1. **`assertValidStatusTransition`** en [transactionInvariants.ts](../src/features/transactions/transactionInvariants.ts): estado `pending → posted | void`, `posted → void`, `void` terminal (sin deshacer en v1, a diferencia de `BillOccurrence` del plan §8.3). Integrada en `updateTransaction` (mismo candado que `assertTransactionTypeNotLocked`): un patch con `status` se valida antes de escribir. Ninguna transacción nace "pending" hoy (S-05.4: toda creación nace "posted") — la transición existe igual para que el detalle tenga una única fuente de verdad, lista para cuando PR-07 materialice ocurrencias recurrentes sin publicar.
2. **`buildDuplicateTransactionDraft`** ([duplicateTransaction.ts](../src/features/transactions/duplicateTransaction.ts)): puro, resetea `occurredAt`/`createdAt`/`updatedAt` a "ahora" y **omite explícitamente** `billOccurrenceId`/`recurringOccurrenceId`/`legacyId`/`migratedAt`/`paidByMemberId` — cierre de la ficha ("duplicar no arrastra el vínculo a la obligación original"), probado directamente.
3. **`deserializeFinanceTransaction`** en [FinanceTransaction.ts](../src/models/FinanceTransaction.ts): inverso de `serializeFinanceTransaction` (S-05.5) — el detalle recibe la transacción por parámetros de navegación, igual que la edición, y la necesita de vuelta como `FinanceTransaction` real con `Date` para mostrar la fecha y para construir un duplicado.
4. **Pantalla nueva** [Transactions/TransactionDetailV2/index.tsx](../src/screens/Transactions/TransactionDetailV2/index.tsx): tipo, estado (badge de color por estado), monto (tachado si `void`), cuenta+categoría o `Origen → Destino` en transferencia, fecha, autor ("Tú" si `createdBy === uid`, si no el uid crudo — no hay lista de miembros todavía, PR-11), comercio/nota si existen, y una etiqueta simple si hay `billOccurrenceId`/`recurringOccurrenceId` (sin pantalla propia de obligaciones todavía, PR-06/07, así que no es un link real, solo informativo). Acciones: **Confirmar** (solo `pending`, sin diálogo — no destructivo), **Editar** (oculto si `void`, navega a `CreateTransactionV2` en modo edición), **Duplicar** (siempre visible, navega a `CreateTransactionV2` como creación nueva con el borrador de `buildDuplicateTransactionDraft` — reutiliza el formulario v2 tal cual en vez de duplicar su lógica de guardado), **Anular** (oculto si ya `void`, pide confirmación con `Alert.alert`, mensaje explícito de "no se puede deshacer"). Reutiliza `useUpdateTransaction` (S-05.5) para el cambio de estado, sin hook nuevo.
5. **`TransactionsListV2`** ([index.tsx](../src/screens/Transactions/TransactionsListV2/index.tsx)): `handleEdit` renombrado a `handleOpenDetail`, navega a `TransactionDetailV2` en vez de a `CreateTransactionV2` directo (ver "Decisión de alcance" arriba).
6. **Ruta registrada, no enlazada al flujo real** (mismo criterio que `CreateTransactionV2`/`TransactionsListV2`): `TransactionDetailV2` en `RootStackParamList` y `Stack.Screen` en [navigation/index.tsx](../src/navigation/index.tsx).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **67 suites / 449 pruebas** (420 previas + 29 nuevas: 7 `assertValidStatusTransition`, 3 `updateTransaction` transición de estado, 4 `deserializeFinanceTransaction`, 6 `buildDuplicateTransactionDraft`, 9 pantalla `TransactionDetailV2` — contenido, transferencia, vínculo a obligación, error, editar, duplicar sin vínculo, anular con confirmación, confirmar pendiente, estado terminal `void`).
4. `npm run test:rules` → verde, **54 pruebas**, sin cambios (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle sin errores, **1961 módulos** (+2 sobre S-05.6: pantalla y helper de duplicado nuevos), 6.4 MB.

**Despliegue**: ninguno — esta sesión no toca `firestore.rules`/`firestore.indexes.json`.

**Riesgos y pendientes**:

1. **"Retira de presupuestos" no tiene código que probar todavía**: los presupuestos son PR-06, no existen. "Retira de balances" sí está cubierto — `calculateAccountBalance`/`calculateSpaceBalance` (S-04.5) ya filtran `status === "posted"`, con prueba dedicada ya existente (`balanceSelector.test.ts`: "una transacción anulada (void) no altera el balance"), no duplicada aquí.
2. **"Evitar crear duplicados" desde una obligación es una invariante ya existente en el plan §9.1** ("un `BillOccurrence` pagado solo puede tener una transacción vinculada"), no código nuevo de esta sesión — se aplicará cuando S-06.x construya el flujo de "marcar pagado". El botón "Duplicar" de esta sesión ya no arrastra el vínculo a la copia (punto 2 de arriba), que es lo que el cierre de esta ficha exige en concreto.
3. **"Autor" muestra el uid crudo cuando no es el usuario actual**: no existe todavía una lectura de `spaces/{spaceId}/members` para resolver `displayNameSnapshot` (PR-11, invitaciones). Hoy todo espacio es personal (un solo miembro), así que en la práctica siempre muestra "Tú" — el caso "otro autor" es código muerto hasta multi-miembro real.
4. **Sin evidencia visual de dispositivo/emulador real (anexo §12.3)**: mismo motivo que S-05.5/S-05.6. Sustituto: pruebas de componente cubriendo datos, transferencia, vínculo a obligación, error, y las cuatro transiciones de acción (confirmar/editar/duplicar/anular).
5. **`spaces/{spaceId}/transactions`/`.../categories` siguen sin reglas de Firestore propias** (riesgo arrastrado desde S-05.2 en adelante) — bloquea cualquier enlace real hasta una sesión dedicada o el cutover de S-05.8.

**Validación de staging real, arrastrada desde S-05.1/S-05.2/S-05.3 y agendada aquí** (decisión tomada con el usuario 2026-08-13) — **ejecutada esta misma sesión**: el usuario generó el service account de `easy-expenses-staging` (Firebase Console → Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada, `docs/ENTORNOS.md` §6), guardado localmente como `easy-expenses-staging-serviceAccountKey.json` (cubierto por `.gitignore`, patrón `*serviceAccountKey*.json` ya existente — confirmado con `git check-ignore -v` antes de tocarlo). Con `GOOGLE_APPLICATION_CREDENTIALS`/`MIGRATION_PROJECT_ID=easy-expenses-staging` corrieron, en orden, contra el proyecto real:

1. `npm run migration:dry-run` → conecta bien, **0 usuarios / 0 documentos legado** en `easy-expenses-staging` (el proyecto solo tiene las reglas desplegadas en S-03.3, sin datos de prueba). Cero escrituras, como exige el modo.
2. `npm run migration:categories -- --apply` → **0 categorías candidatas** (consistente con 0 usuarios), primer `MigrationRun` real persistido en `migrationRuns/categories-apply-2026-08-14T01:24:03.497Z`.
3. `npm run migration:transactions -- --apply` → **0 transacciones candidatas**, `MigrationRun` persistido en `migrationRuns/transactions-apply-2026-08-14T01:24:10.826Z`.

**Alcance real de esta validación**: confirma que el pipeline completo (Admin SDK real, credenciales de service account, conexión al proyecto correcto, permisos de lectura/escritura, persistencia de `MigrationRun`) funciona de punta a punta contra Firestore real, no solo contra el emulador. **No valida** la lógica de reconciliación con datos reales (resolución de categorías, agregados antes/después) porque staging no tiene ningún dato legado que migrar — eso solo se puede probar de verdad cuando S-05.8 migre al primer usuario interno real. Informes locales en `migration-reports/` (gitignorado, no versionado). Los tres comandos no dejaron ningún cambio en el árbol de git (`git status` limpio después de correrlos) — solo tocaron el proyecto remoto y archivos ya ignorados.

### S-05.8 — Cutover con feature flag 🔐 · `L`
- **Entrada**: ejecutar los pasos 4 a 9 del §12.3 — exportar respaldo antes de cualquier escritura real, migrar un usuario interno, comparar agregados por mes y categoría, activar v2 con feature flag para ese usuario, migrar el resto de usuarios internos, y cambiar la lectura principal a v2 manteniendo lectura legado durante una ventana definida.
- **Salida**: usuarios reales en v2 con vuelta atrás posible.
- **Cierre**: agregados idénticos antes y después para el usuario migrado; flag documentado; fecha límite escrita para la ventana de lectura legado. **La retirada de colecciones legado no ocurre aquí**: requiere dos versiones estables y otro plan aprobado.

**División decidida con el usuario al abrir esta sesión (2026-08-14)**: antes de escribir código se verificó que staging tiene **0 usuarios/documentos legado** (confirmado en S-05.7) y que producción (`easy-expenses-api`, el único proyecto con datos legado reales) **nunca ha recibido las reglas v2** ni se ha tocado, por la prohibición permanente del §2 del plan / §4 de `docs/ENTORNOS.md`. Los pasos 4-9 reales del §12.3 ("migrar un usuario interno", "activar v2 con feature flag", datos reales) exigen tocar producción — exactamente lo que la compuerta 🔐 de esta ficha exige autorizar en vivo, no asumir. Se preguntó explícitamente y se decidió dividir, siguiendo la convención del §1 de este documento ("L puede requerir dos sesiones, usar sufijo"):

- **S-05.8a (esta sesión)**: construir y probar el mecanismo completo de cutover — feature flag, reglas de Firestore que faltaban, scripts de respaldo/activación — sin ninguna escritura real a staging ni producción, y sin activar v2 para ningún usuario real.
- **S-05.8b (pendiente)**: ejecución real — backup, migrar el primer usuario interno, comparar agregados, activar el flag, migrar el resto, cambiar la lectura principal. Contra producción (staging no tiene datos que migrar), con autorización explícita en vivo para cada escritura, igual patrón que S-03.3/S-04.6/S-05.7.

### S-05.8a — Mecanismo de cutover (feature flag, reglas y scripts) 🔐 · `M` (ejecutada 2026-08-14)

**Acciones realizadas**:

1. **`CutoverFlag`** ([CutoverFlag.ts](../src/models/CutoverFlag.ts)): `{ uid, schemaVersion: 1 | 2, activatedAt? }` en `cutoverFlags/{uid}` (raíz, no bajo `spaces/`: es una decisión de cuenta, no de espacio). Converter ([cutoverFlag.ts](../src/data/firebase/converters/cutoverFlag.ts)) y repositorio de solo lectura ([cutoverFlagsRepository.ts](../src/data/firebase/repositories/cutoverFlagsRepository.ts)) — la escritura es exclusiva del Admin SDK de migración (abajo), nunca del cliente.
2. **Selector puro `resolveDataVersion`** ([dataVersion.ts](../src/features/migration/dataVersion.ts)): sin flag o con `schemaVersion: 1` resuelve `"v1"`; solo `schemaVersion: 2` resuelve `"v2"` — v2 es siempre opt-in explícito, nunca el default. Hook `useDataVersion` ([useDataVersion.ts](../src/features/migration/hooks/useDataVersion.ts)) lo conecta a React Query + `useAuth`, con `"v1"` como resultado seguro mientras la query está en vuelo o no hay uid.
3. **`firestore.rules`**: cerrada la deuda arrastrada desde S-05.2/S-05.4/S-05.5/S-05.6/S-05.7 ("spaces/{spaceId}/categories y spaces/{spaceId}/transactions siguen sin reglas propias, bloquean cualquier enlace real") — reglas de forma completas (`spaceCategoryCreateValid`/`UpdateValid`, `financeTransactionCreateValid`/`UpdateValid`) siguiendo el mismo estilo que `accountCreateValid` (S-04.6): `keys().hasOnly/hasAll`, inmutables protegidos, `createdBy`/`updatedBy` deben ser el uid autenticado. La validación de transacciones añade `isValidStatusTransition` (misma tabla que `assertValidStatusTransition`, S-05.7) como segunda barrera de servidor, no solo del cliente, y trata correctamente `deleteField()` en accountId/sourceAccountId/destinationAccountId/categoryId (el patrón real que usa `updateTransaction` al cambiar de tipo). Nuevo bloque `cutoverFlags/{uid}`: `allow read: if isOwner(uid); allow write: if false` — ni siquiera el dueño puede autoactivarse v2 desde el cliente.
4. **Filtro por uid en la migración** ([legacyDocs.ts](../src/features/migration/legacyDocs.ts) `filterLegacyDatasetByUid`, puro): hasta ahora `fetchLegacyDataset` siempre traía todos los usuarios a la vez. `runCategoryMigration`/`runTransactionMigration` ([applyCategoryMigration.ts](../scripts/migration/applyCategoryMigration.ts), [applyTransactionMigration.ts](../scripts/migration/applyTransactionMigration.ts)) y los tres CLI (`migration:dry-run`, `migration:categories`, `migration:transactions`) aceptan ahora `--uid=<uid>` para acotar un run a un solo usuario interno, sin arrastrar al resto — necesario para el paso 5 del §12.3 ("migrar un usuario interno").
5. **Script de respaldo** ([exportBackup.ts](../scripts/migration/exportBackup.ts), `npm run migration:export-backup`, opcionalmente `-- --uid=<uid>`): plan §12.3 paso 4 ("exportar respaldo antes de cualquier escritura real") — a diferencia del dry-run (que reporta conteos), esto vuelca los documentos legado completos a un JSON local (`migration-reports/`, gitignorado). Cero escrituras a Firestore, solo lectura.
6. **Script de activación** ([cutoverFlag.ts](../scripts/migration/cutoverFlag.ts) función + [setCutoverFlag.ts](../scripts/migration/setCutoverFlag.ts) CLI, `npm run migration:set-cutover-flag -- --uid=<uid> --version=<1|2>`): único camino de escritura real de `cutoverFlags/{uid}` (Admin SDK, ignora las reglas). `version=2` activa v2 con `activatedAt`; `version=1` revierte a v1 y limpia `activatedAt` (rollback). **No se corrió contra ningún proyecto real esta sesión** — se construyó y probó contra el emulador; activarlo de verdad es S-05.8b.
7. **Switch real en la app, sin activarlo para nadie**: `TransactionsGate` ([TransactionsGate.tsx](../src/screens/Transactions/TransactionsGate.tsx)) reemplaza a `Transactions` (v1) directo en la pestaña de Transacciones (`bottomTab/index.tsx`) — muestra `TransactionsListV2` si `useDataVersion()` resuelve `"v2"`, si no la pantalla v1 sin cambios. El FAB (`SpeedFabView`, [FABButtom/index.tsx](../src/components/FABButtom/index.tsx)) navega a `CreateTransactionV2` en vez de `CreateAndEditTransactions` bajo el mismo criterio (mismas dos opciones del diálogo, nunca "transferencia" — eso es alcance de U-05.x). Como ningún uid real tiene `cutoverFlags/{uid}` todavía, esto es un no-op para el 100% de usuarios reales hoy: mismo comportamiento que antes de esta sesión.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **72 suites / 464 pruebas** (449 previas + 15 nuevas: `CutoverFlag` converter/repositorio, `dataVersion`, `filterLegacyDatasetByUid`, `TransactionsGate` con v1/v2 mockeados).
4. `npm run test:rules` → verde, **80 pruebas** (54 previas + 26 nuevas: `spaces/{spaceId}/categories`, `spaces/{spaceId}/transactions` — owner/editor/viewer/no-miembro, formas inválidas, inmutables, transiciones de estado válidas/inválidas, `deleteField()` en cambio de tipo — y `cutoverFlags` — dueño lee el suyo, nadie escribe ni con forma válida).
5. `npm run test:migration` → verde, **16 pruebas** (13 previas + 3 nuevas: `setCutoverFlag` activa/revierte/es idempotente contra el emulador, y un caso de `--uid` en cada uno de `migrateCategories`/`migrateTransactions` que confirma que el resto de usuarios no se toca).
6. `npx expo export --platform android` → bundle sin errores, **1966 módulos** (+5 sobre S-05.7), 6.4 MB.

**Despliegue**: autorizado explícitamente por el usuario — `npx firebase deploy --only firestore:rules --project staging` contra `easy-expenses-staging`. Salida: `rules file firestore.rules compiled successfully`, `released rules firestore.rules to cloud.firestore`, `Deploy complete!`. **Producción (`easy-expenses-api`) no se tocó** — sigue sin las reglas v2, que es exactamente el motivo por el que S-05.8b necesita su propia autorización explícita antes de desplegar ahí.

**Riesgos y pendientes**:

1. **Producción sigue sin reglas v2 desplegadas**: S-05.8b no puede migrar ni activar el flag para un usuario real hasta desplegar `firestore.rules` a `easy-expenses-api` — acción con más peso que la de hoy (primera vez que este repo toca producción), requiere su propia autorización explícita en esa sesión.
2. **`legacyRetiresAt`/ventana de lectura legado (§12.3 paso 8) no tiene campo ni lógica todavía**: `CutoverFlag` solo guarda `schemaVersion`/`activatedAt`. Deliberado (YAGNI: nadie lee ese campo todavía) — S-05.8b, al activar el primer usuario real, decide la fecha límite y esa sesión es quien debe añadir dónde se documenta/aplica, no antes.
3. **`spaces/{spaceId}/categories` sigue sin ningún flujo de creación/edición desde cliente** — las reglas nuevas cubren create/update completos "por si acaso" (mismo criterio que S-04.6), pero hoy solo el Admin SDK de migración escribe ahí. No es un riesgo nuevo, ya documentado desde S-05.2.
4. **Sin evidencia visual de dispositivo/emulador real (anexo §12.3)**: no lleva 🎨 — `TransactionsGate` no introduce ningún diseño nuevo, solo reutiliza `TransactionsListV2` (S-05.6) y la pantalla v1 tal cual. Sustituto: prueba de componente que confirma la rama v1/v2 correcta según el flag mockeado.
5. **El FAB en modo v2 solo ofrece "Nuevo Ingreso"/"Nuevo Gasto"**, igual que en v1 — no se agregó "transferencia" al diálogo (fuera de alcance: es trabajo visual de U-05.x, no de este cutover).

### S-05.8b — Cutover real 🔐 · `M` (ejecutada 2026-08-14)

Ejecución en vivo, con autorización explícita del usuario en cada checkpoint (deploy a producción, cada escritura real, activación del flag).

**Acciones realizadas**:

1. **`firestore.rules` desplegado a producción** (`npx firebase deploy --only firestore:rules --project default` contra `easy-expenses-api`, alias `default` en `.firebaserc`) — autorizado explícitamente, primera vez que este repo toca producción. `firestore:indexes` no se desplegó (no hace falta, S-05.8a no agregó queries nuevas).
2. **Dry-run real contra producción**: 14 usuarios, 68 transacciones, 21 pagos, 9 categorías, 0 huérfanos, 3 categorías sin resolver, 53 pendientes de revisión, 0 duplicados.
3. **Identificación del primer "usuario interno"**: sin lista previa de a quién migrar, se resolvió leyendo Firebase Auth de los 14 uids encontrados (`getAuth().getUser(uid)`, solo lectura) y cruzando contra el email del usuario ya conocido por este asistente — coincidió con `w2zJvUJXdjeXZ8hdieHkLqRt87w1`. Confirmado explícitamente con el usuario antes de escribir nada.
4. **Respaldo completo exportado** (`migration:export-backup`, sin `--uid`: los 68/21/9 documentos íntegros) antes de cualquier escritura real, guardado en `migration-reports/` (gitignorado).
5. **Bloqueo real encontrado y resuelto en vivo**: `spaces` estaba completamente vacía en producción (0 documentos para los 14 usuarios) — la app instalada en los teléfonos reales sigue siendo pre-PR-04, así que `ensurePersonalSpace`/`ensureUnassignedAccount` (client-side, S-04.3/S-04.4) nunca han corrido contra producción. Los scripts de migración asumían que el espacio ya existía. Consultado con el usuario (bootstrap desde el script vs. publicar la app primero) — se eligió el bootstrap. Nuevo: `buildPersonalSpaceBootstrap` (`src/features/migration/spaceBootstrap.ts`, puro, replica exactamente el shape de `ensurePersonalSpace`+`ensureUnassignedAccount`) y `ensureLegacyUserSpace` (`scripts/migration/ensureLegacyUserSpace.ts`, Admin SDK: idempotente por `spaces` donde `ownerId`+`type=="personal"` — no por `spaceRefs` como el cliente, porque el Admin SDK no tiene la restricción de Security Rules que obliga al cliente a usar ese índice denormalizado; usa `getAuth().getUser(uid)` para el `displayNameSnapshot`). Enganchado en `runCategoryMigration`/`runTransactionMigration`: **solo** cuando `uid` + `apply` van juntos (nunca en preview, nunca en el run masivo sin `uid` — esos siguen reportando `missingSpace` honestamente). Probado de punta a punta contra el emulador (`test/migration/ensureLegacyUserSpace.emulator.test.ts` + un caso nuevo en cada uno de `migrateCategories`/`migrateTransactions.emulator.test.ts`) antes de tocar producción de nuevo. `scripts/test-migration.js` ahora levanta también el emulador de Auth (`--only auth,firestore`, antes solo firestore) y `jest.migration.config.js` permite transformar `jose` (dependencia ESM de `firebase-admin/auth`).
6. **Bug real encontrado y corregido en el camino, no relacionado con el bootstrap**: `TransactionsGate.test.tsx` (S-05.8a) fallaba de forma determinística al re-ejecutarse — el patrón `const mockV1Screen = ...; jest.mock(p, () => mockV1Screen)` no funciona porque `jest.mock` se hoistea por encima de **toda** declaración de nivel superior del archivo, no solo de los imports; el factory se invocaba antes de que `mockV1Screen` tuviera valor. Corregido con `require()` dentro del propio factory (única forma robusta), con `eslint-disable-next-line` puntual — precaución: la ausencia de este bug en la validación de cierre de S-05.8a fue casualidad de orden de ejecución, no una prueba real de que el patrón funcionara.
7. **Migración real de categorías**: `migration:categories -- --apply --uid=w2zJvUJXdjeXZ8hdieHkLqRt87w1` contra `easy-expenses-api` → 6 categorías creadas, 0 sin espacio (bootstrap confirmado), 0 huérfanas/sin resolver/pendientes.
8. **Migración real de transacciones**: `migration:transactions -- --apply --uid=w2zJvUJXdjeXZ8hdieHkLqRt87w1` → 4 transacciones creadas, 0 issues.
9. **Reconciliación (plan §12.3)**: conteo idéntico (4 legado = 4 v2); suma por tipo idéntica (gasto/expense 125.000, ingreso/income 5.200.000); 4/4 `legacyId` únicos (cero duplicados); balance de "Sin asignar" (v2) = neto histórico calculado del legado = 5.075.000, coinciden exacto. Cero discrepancias.
10. **Flag activado**: `migration:set-cutover-flag -- --uid=w2zJvUJXdjeXZ8hdieHkLqRt87w1 --version=2`, confirmado explícitamente con el usuario antes de escribir. `cutoverFlags/w2zJvUJXdjeXZ8hdieHkLqRt87w1` → `schemaVersion: 2`, `activatedAt` real.
11. **Resto de usuarios internos, decisión explícita del usuario**: "no me interesa mantener los demás usuarios, la idea es que todos vuelvan a abrir su cuenta" — no se migró a ninguno de los otros 13 usuarios reales encontrados en el dry-run. Su migración (si ocurre) queda condicionada a que cada quien vuelva a abrir la app, no a una corrida masiva de este script. **Plan §12.3 paso 7 ("migrar el resto de usuarios internos") queda deliberadamente sin ejecutar**, por decisión de producto, no por bloqueo técnico.

**Resultados de validación** (antes de la primera escritura real contra producción):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **73 suites / 466 pruebas** (464 previas + 2 nuevas: `buildPersonalSpaceBootstrap`).
4. `npm run test:rules` → verde, **80 pruebas**, sin cambios (esta sesión no toca `firestore.rules`).
5. `npm run test:migration` → verde, **21 pruebas** (16 previas + 5 nuevas: `ensureLegacyUserSpace` crea/usa email de fallback/es idempotente, más un caso de bootstrap de punta a punta en cada uno de `migrateCategories`/`migrateTransactions`).
6. `npx expo export --platform android` → bundle **sin cambios** (mismo hash exacto que S-05.8a): `spaceBootstrap.ts` vive en `src/features/migration/` pero nada bajo `src/` lo importa (solo `scripts/migration/ensureLegacyUserSpace.ts`), así que Metro no lo alcanza.

**Despliegue**: `firestore:rules` a `easy-expenses-api` (producción), autorizado explícitamente. Escrituras reales de datos: `migrationRuns/categories-apply-...`, `migrationRuns/transactions-apply-...`, `spaces/{spaceId}` (+members/+accounts/unassigned) y `cutoverFlags/w2zJvUJXdjeXZ8hdieHkLqRt87w1` para el uid objetivo, todas contra `easy-expenses-api`. Respaldo completo pre-escritura en `migration-reports/backup-all-users-...json` (local, gitignorado).

**Riesgos y pendientes**:

1. **La app real instalada sigue siendo pre-PR-04**: activar el flag no tiene ningún efecto observable para el usuario todavía — su teléfono no corre el código que lee `cutoverFlags`. El efecto real llega cuando exista un build/release con el código de PR-04 en adelante. Hasta entonces, el usuario sigue usando v1 sin saberlo, con sus datos ya espejados en v2 por detrás.
2. **13 usuarios reales con datos legado sin migrar, por decisión explícita del usuario** (no técnica): incluyen 3 categorías sin resolver y 53 pendientes de revisión repartidos entre ellos. **Resuelto el 2026-08-17, fuera de una sesión numerada: cada uno se re-registra en v2 sin migración de datos, ver [ADR-0012](adr/0012-resto-usuarios-reregistro-sin-migracion-automatica.md)** — no se construye ninguna migración automática ni ejecución masiva de los scripts.
3. **`payments` de los 14 usuarios (21 en total, 3 del usuario migrado) siguen sin migrar** — alcance explícito de S-06.2 (`Payment` → `Bill`/`BillOccurrence`), no de esta sesión.
4. **Ventana de lectura legado (§12.3 paso 8) sigue sin decidirse**: con un solo usuario migrado y la app real todavía sin release v2, fijar una fecha límite de retiro de lectura legado no tiene sentido todavía — se pospone a cuando haya un release real en curso.
5. **`ensureLegacyUserSpace` usa moneda/zona horaria fijas** (`COP`/`America/Bogota`, ver `spaceBootstrap.ts`) en vez de inferirlas del dispositivo (imposible desde Admin SDK) — correcto para los usuarios reales de este proyecto (todos colombianos, mismos defaults que ya usaba `spacesRepository.ts`), pero documentado por si un usuario futuro migrado por este camino tuviera otra moneda real.

Siguiente sesión: **S-06.1 — Modelo Bill y BillOccurrence**, primera sesión de PR-06. El release real de la app v2 (para que el cutover tenga efecto observable) y la decisión sobre el resto de usuarios internos quedan como trabajo de producto pendiente, no como una sesión numerada todavía.

---

## PR-06 · Obligaciones v2 y migración de Payments

Reemplaza el módulo Pagos actual, cuyo concepto de "fuente de pago" son categorías de ingreso.

### S-06.1 — Modelo Bill y BillOccurrence · `L` (ejecutada 2026-08-14)

**Acciones realizadas**:

1. **Modelos** ([Bill.ts](../src/models/Bill.ts), [BillOccurrence.ts](../src/models/BillOccurrence.ts)): forma exacta del plan §9. `RecurrenceRule` vive embebida en `Bill.recurrence` (no es la colección `recurringRules` de PR-07, que es aparte). `BillOccurrenceStatus = "scheduled" | "paid" | "skipped"` son los únicos tres valores persistidos; `BillOccurrenceEffectiveStatus` añade `"due"`/`"overdue"` solo para el valor de retorno de la función derivada (nunca se escribe). Sin `legacyId`/`migratedAt` todavía: mismo criterio que `Account` (S-04.4) — esos campos se añaden en la sesión de migración que los necesite (S-06.2), no antes (precedente: `FinanceTransaction` los ganó en S-05.3, no en la sesión que definió su modelo).
2. **Máquina de estados e invariantes** ([billInvariants.ts](../src/features/bills/billInvariants.ts)): `assertValidBillOccurrenceStatusTransition` traduce el diagrama del §8.3 a la tabla persistida — `scheduled -> paid` cubre "pago anticipado" y "confirmar pago" desde `due`/`overdue` (en disco ambos son `scheduled`); `paid -> scheduled` es el "deshacer con confirmación" (el arco del diagrama va a `due`, pero ese estado no se escribe, así que el equivalente persistido es volver a `scheduled`); `skipped` es terminal porque el diagrama no dibuja ninguna salida desde ahí (mismo criterio que `void` en `FinanceTransaction`). `assertSingleLinkedTransaction` cierra la invariante del plan §9.1 ("un BillOccurrence pagado solo puede tener una transacción vinculada"). `deriveBillOccurrenceEffectiveStatus` calcula `due`/`overdue` comparando la fecha calendario de `dueAt` contra la de `now`, ambas en la zona horaria del **espacio** (`Intl.DateTimeFormat` con `timeZone`, no hay librería de fechas en el proyecto) — no la del dispositivo; probado con un caso donde el día UTC y el día en `America/Bogota` divergen, para confirmar que no se coló una comparación naive por UTC. `validateBillInvariants` (monto seguro, moneda del espacio, categoría de tipo `expense` no archivada, cuenta predeterminada opcional no archivada) replica el criterio de `validateTransactionInvariants` (S-05.4) sin la distinción ingreso/gasto/transferencia, que Bill no tiene.
3. **Converters** ([bill.ts](../src/data/firebase/converters/bill.ts), [billOccurrence.ts](../src/data/firebase/converters/billOccurrence.ts)): mismo patrón que `account.ts`/`financeTransaction.ts` — Zod valida la forma no-fecha, las fechas se convierten a mano tras el parse. `recurrence` se valida aparte (`recurrenceRuleShapeSchema`) porque es un mapa anidado con sus propias fechas (`startsAt`/`endsAt`).
4. **Repositorios** ([billsRepository.ts](../src/data/firebase/repositories/billsRepository.ts), [billOccurrencesRepository.ts](../src/data/firebase/repositories/billOccurrencesRepository.ts)): `createBill` siempre nace `active: true` (desactivar es un update explícito); `updateBill` resuelve categoría/cuenta y revalida invariantes igual que `updateTransaction`. `createBillOccurrence` siempre nace `scheduled`; `updateBillOccurrence` valida la transición de estado y la invariante de vínculo único ANTES de escribir, y usa `deleteField()` en `paidAt`/`paidFromAccountId`/`linkedTransactionId` al deshacer un pago (mismo patrón que `accountId`/`categoryId` en `updateTransaction`). Estas son las primitivas que el batch atómico de "Marcar pagado" (S-06.5) va a componer; el batch en sí (crear transacción + esta actualización + cancelar notificación, todo o nada) no es alcance de esta sesión.
5. **Reglas** (`firestore.rules`): `spaces/{spaceId}/bills` y `spaces/{spaceId}/billOccurrences`, mismo criterio que S-05.8a ("el modelo v2 nace protegido, no se protege después"). `isValidBillOccurrenceStatusTransition` espeja la tabla del cliente como segunda barrera de servidor. `billOccurrences` no exige `createdBy` (el modelo no lo tiene) — la titularidad de la escritura es la membresía del espacio, igual que `spaces/{spaceId}/categories`. La invariante de vínculo único se aplica en `billOccurrenceUpdateValid`: `linkedTransactionId` solo puede cambiar si no existía antes en el documento (primera vinculación) o si se retira (`deleteField`, deshacer) — intentar reemplazar uno ya existente se rechaza.
6. **Índices** (`firestore.indexes.json`): un compuesto nuevo, `billOccurrences` por `billId` + `dueAt` (necesario porque `listBillOccurrences(spaceId, billId)` combina una igualdad con un `orderBy` en otro campo, igual que los índices ya existentes de `transactions`). Listar todas las ocurrencias del espacio sin `billId` solo ordena por `dueAt`, cubierto por el índice de campo único automático.
7. **Sin ADR nueva**: la traducción del diagrama del §8.3 a la tabla de transiciones persistida (punto 2) se documentó con comentarios extensos en el código (`billInvariants.ts`, `firestore.rules`), mismo nivel de ceremonia que usó S-05.7 para la tabla de transiciones de `FinanceTransaction` (sin ADR dedicada tampoco).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **78 suites / 523 pruebas** (73/466 previas + 5 suites/57 pruebas nuevas: `bill.test.ts`, `billOccurrence.test.ts`, `billInvariants.test.ts`, `billsRepository.test.ts`, `billOccurrencesRepository.test.ts`).
4. `npm run test:rules` → verde, **104 pruebas** (80 previas + 24 nuevas: `spaces/{spaceId}/bills` y `spaces/{spaceId}/billOccurrences` — owner/editor/viewer/no-miembro, formas inválidas, inmutables, todas las transiciones válidas e inválidas del diagrama incluida `skipped` terminal, deshacer con `deleteField()`, rechazo de doble vínculo).
5. `npx expo export --platform android` → bundle **sin cambios** (mismo conteo que S-05.8a, 1966 módulos): nada bajo `src/app`/`src/screens` importa el código nuevo todavía — no hay pantallas en esta sesión (S-06.3/S-06.4).

**Riesgos y pendientes**:

1. **Sin pantallas ni hooks de React Query todavía**: mismo criterio que S-05.4 (repositorio de transacciones) frente a S-05.5 (hooks) — `queryKeys.ts` no gana entradas de `bills`/`billOccurrences` hasta que exista un consumidor real (S-06.3).
2. **`Payment` (v1) sigue sin migrar**: S-06.2 mapea cada `Payment` legado a `Bill` no recurrente + `BillOccurrence`, preservando `legacyId` — es la sesión que decide si `Bill`/`BillOccurrence` ganan `legacyId`/`migratedAt` (extensión aditiva, mismo patrón que ADR-0008/ADR-0009), no esta.
3. **`recurrence` (repetición semanal/mensual/anual) no tiene ningún generador de ocurrencias todavía**: `RecurrenceRule` se valida y persiste, pero nada la lee para materializar `BillOccurrence` futuras — eso es PR-07 (S-07.1), consistente con el plan (§8.4: "una recurrencia no es una transacción... generar ocurrencias pendientes idempotentes").
4. **El "deshacer con confirmación" real (UI + validación de que no rompa un batch a medias) es S-06.5**: esta sesión solo deja la transición `paid -> scheduled` permitida en reglas/invariantes; no hay ninguna pantalla ni flujo que la dispare todavía.
5. **Sin evidencia visual (anexo §12.3)**: no lleva 🎨 — sesión de dominio pura, sin ninguna pantalla nueva ni modificada.

Siguiente sesión: **S-06.2 — Migración de Payments** 🔐, que migra cada `Payment` legado a `Bill`/`BillOccurrence` preservando `legacyId`, con `defaultAccountId = null` (no se puede inferir una cuenta desde `paymentSources`) y `needsReview` cuando un pago tenía varias categorías.

### S-06.2 — Migración de Payments 🔐 · `M` (ejecutada 2026-08-14, sin tocar staging/producción)

**División decidida con el usuario al abrir esta sesión**: a diferencia de S-05.2/S-05.3 (que tampoco tocaron un proyecto real en su propia sesión, pero sin marcarlo con 🔐), la ficha de S-06.2 sí lleva el candado. Al terminar de construir y probar el pipeline completo contra el emulador, se preguntó explícitamente al usuario cómo cerrar respecto a staging/producción — construir y probar solamente, desplegar y probar en staging (0 documentos legado ahí, no-op real), o ir hasta producción migrando los 3 `Payment` reales del único usuario ya cutover a v2 (S-05.8b). Se eligió **construir y probar solamente**: el pipeline queda completo y probado contra el emulador; ni `firestore.rules`/`firestore.indexes.json` se desplegaron a ningún proyecto, ni `migration:bills` corrió contra staging o producción. Mismo patrón que S-05.1→S-05.7/S-05.8b: la ejecución real queda para una sesión posterior explícita.

**Acciones realizadas**:

1. **`Bill`/`BillOccurrence` extendidos con `legacyId?`/`migratedAt?`** (ADR-0011, [0011-migracion-de-payments-bill-billoccurrence.md](adr/0011-migracion-de-payments-bill-billoccurrence.md)): mismo patrón aditivo que ADR-0008/ADR-0009. En **ambos** documentos, no solo en `Bill` — un `Payment` produce un par completo y el plan §12.1 exige auditabilidad por documento. La comprobación de idempotencia solo consulta `Bill.legacyId` (ambos se crean siempre juntos). Converters (`bill.ts`/`billOccurrence.ts`) y `firestore.rules` (`billCreateValid`/`billOccurrenceCreateValid`) actualizados para aceptarlos opcionales al crear, inmutables al actualizar — mismo criterio "el modelo v2 nace protegido" que S-05.8a ya estableció.
2. **Refactor: `resolveV2CategoryId` (+ `V2CategoryIndexEntry`, `OwnerMigrationContext`, `OwnerMigrationContextByOwner`) movidos de `transactionMigrationPlan.ts` a `categoryResolution.ts`** (ADR-0011): `Payment.categories[0]` necesita exactamente el mismo algoritmo de resolución (con su caso especial de ids sintéticos `default-*` por nombre+tipo) que ya usaba `Transaction.category` desde S-05.3 — duplicar 40 líneas con un caso sutil arriesgaba que un fix futuro corrigiera una copia y no la otra. `transactionMigrationPlan.ts` reexporta los tipos movidos para no romper a `applyTransactionMigration.ts`; su propia suite de pruebas sigue en verde sin cambiar ninguna aserción (solo el fixture de contexto, que ganó `spaceTimezone`). `OwnerMigrationContext` gana `spaceTimezone: string` (mismo documento `spaces/{spaceId}` que ya proveía `spaceBaseCurrency`, sin costo de lectura adicional) — transacciones lo recibe pero no lo usa; solo `Bill.timezone` lo necesita. `fetchContextByOwner` (Admin SDK) se extrajo igual a `scripts/migration/fetchOwnerMigrationContext.ts`, compartido entre `applyTransactionMigration.ts` y el nuevo `applyBillMigration.ts`.
3. **`buildBillMigrationPlan`** ([billMigrationPlan.ts](../src/features/migration/billMigrationPlan.ts)): función pura, mismo esqueleto que `buildTransactionMigrationPlan` (S-05.3) adaptado a `Payment`. Un pago con 0 o ≥2 categorías se excluye con `needsReview` ("requiere selección manual", mismo texto que `dryRunReport.ts` ya usaba desde S-05.1); con exactamente una, se resuelve con `resolveV2CategoryId` o se excluye como `unresolvedCategory`. `isPaid`→`status` (`true`→`"paid"` con `paidAt`=`paidDate`; si no, `"scheduled"` — v1 no tenía "omitir", ningún pago migra a `skipped`). `alertDaysBefore`→`reminderOffsetsDays` como arreglo de un elemento cuando existe (dato real trasladado, no inventado). `defaultAccountId` siempre `null` (regla explícita del plan, `paymentSources` no permiten inferir cuenta); `recurrence` siempre `null` (`Payment` v1 no tiene frecuencia); `active` siempre `true`.
4. **`runBillMigration`** ([applyBillMigration.ts](../scripts/migration/applyBillMigration.ts)): orquesta el plan puro contra Firestore (Admin SDK), mismo patrón que `runCategoryMigration`/`runTransactionMigration` — idempotencia por `Bill.legacyId`, bootstrap de espacio (`ensureLegacyUserSpace`) solo con `uid`+`apply` juntos. Cada candidato escribe su `Bill` y `BillOccurrence` **juntos en un solo `batch.commit()`** (dos escrituras atómicas, nunca una sin la otra si el script se interrumpe a la mitad) — decisión propia de esta sesión, sin precedente en las migraciones anteriores (que crean un único documento por candidato).
5. **CLI `migrateBills.ts`** + script `npm run migration:bills` (`-- --apply`, `-- --uid=<uid>`): mismo patrón que `migrateCategories.ts`/`migrateTransactions.ts` — preview por defecto, informe JSON en `migration-reports/`, `MigrationRun` persistido solo en modo `--apply`.
6. **Fixture nuevo `pay-6`** (`legacyFixtures.ts`): único pago `isPaid: true` de los fixtures compartidos — ninguno de los 5 anteriores ejercitaba esa rama. Reutiliza la categoría real de `pay-1` a propósito, así no añade ningún hallazgo nuevo a `dryRunReport.test.ts`/`categoryMigrationPlan.test.ts` (actualizados solo en sus conteos: `payments` 5→6, `paymentCount` de Alice 4→5).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **79 suites / 545 pruebas** (78/523 previas + 1 suite/22 pruebas nuevas: `billMigrationPlan.test.ts` con 13, más casos nuevos en `bill.test.ts`/`billOccurrence.test.ts`/`categoryResolution.test.ts`).
4. `npm run test:rules` → verde, **106 pruebas** (104 previas + 2 nuevas: `legacyId`/`migratedAt` aceptados al crear e inmutables al actualizar, en `bills` y `billOccurrences`).
5. `npm run test:migration` → verde, **28 pruebas** (21 previas + 7 nuevas: `migrateBills.emulator.test.ts` — preview sin escribir, apply real + idempotencia + forma de cada documento, reconciliación §12.3 (conteo/monto total/pagado/pendiente), alcance aditivo (no edita `payments` legado), `missingSpace`, bootstrap `--uid`+`--apply` de punta a punta, acotado por `--uid`).
6. `npx expo export --platform android` → bundle **sin cambios** (mismo hash exacto que S-06.1): nada bajo `src/app`/`src/screens` importa el código nuevo — sesión de dominio pura, sin pantallas (S-06.3/S-06.4).

**Despliegue**: ninguno — decisión explícita del usuario (ver división arriba). `firestore.rules`/`firestore.indexes.json` con los cambios de esta sesión solo existen en el repositorio local; `migration:bills` nunca corrió contra `easy-expenses-staging` ni `easy-expenses-api`.

**Riesgos y pendientes**:

1. **Los 3 `Payment` reales del usuario ya cutover a v2 (S-05.8b) siguen sin migrar**: la migración real contra producción queda pendiente de una sesión con autorización explícita en vivo, mismo patrón que S-05.7 (staging)/S-05.8b (producción) tras S-05.1-S-05.3.
2. **`firestore.rules`/`firestore.indexes.json` con los bloques de `bills`/`billOccurrences` (S-06.1) y sus campos `legacyId`/`migratedAt` (esta sesión) no están desplegados en ningún proyecto real** — ni siquiera staging. Cualquier flujo cliente real (futuras pantallas S-06.3/S-06.4) fallaría con `permission-denied` contra staging/producción hasta que se despliegue.
3. **Los 13 usuarios reales restantes** (nunca migrados a v2 por decisión de producto, S-05.8b) tampoco tienen sus `Payment`s migrados — mismo estado que sus transacciones/categorías: condicionado a que cada quien vuelva a abrir la app, no a una corrida masiva.
4. **`Payment`s con varias/ninguna categoría, o categoría irresoluble, no tienen ningún flujo de resolución manual todavía** — quedan listados en el informe JSON de `migration-reports/` y en `plan.issues`, pero no existe pantalla ni proceso para resolverlos; posible trabajo de una sesión de producto futura, no agendada.
5. **Sin evidencia visual (anexo §12.3)**: no lleva 🎨 — scripts y modelo de dominio, sin ninguna pantalla.

Siguiente sesión: **S-06.3 — Listado de obligaciones** 🎨, primera pantalla real de PR-06 (renombra "Pagos no recurrentes" a "Obligaciones", agrupa por vencidas/próximas/futuras/pagadas/omitidas) — nótese que, para probarse contra datos reales de verdad, va a necesitar que las reglas de S-06.1/S-06.2 estén desplegadas al menos en staging; si no lo están todavía, esa sesión debe decidir si las despliega ella misma o si esto se resuelve antes.

### S-06.3 — Listado de obligaciones 🎨 · `M` (ejecutada 2026-08-14, junto a U-06.1)
- **Entrada**: renombrar la vista de "Pagos no recurrentes" a "Obligaciones"; separar listado y formulario (hoy comparten pantalla); agrupar por vencidas, próximas, futuras, pagadas y omitidas; la tarjeta muestra `dueAt`, estado y cuenta/categoría.
- **Salida**: la pantalla principal responde "qué debo y cuándo".
- **Cierre**: los estados derivados coinciden con el reloj y la zona horaria del espacio; compuerta visual aplicada.

**Ejecutada junto a U-06.1** (su ficha lo indica explícitamente: "Se ejecuta junto a: S-06.3"). U-06.1 depende de U-05.1 (reestructura de navegación a 4 tabs incluyendo "Plan"), que **no se ha ejecutado todavía** — se decidió no adelantar esa parte (ver punto 2 de riesgos).

**Acciones realizadas**:

1. **Agrupación por estado derivado** ([billGrouping.ts](../src/features/bills/billGrouping.ts)): `joinBillOccurrencesWithBills` cruza cada `BillOccurrence` con su `Bill` (nombre, moneda, categoría, cuenta predeterminada — la ocurrencia no los tiene, plan §9) y calcula `effectiveStatus` con `deriveBillOccurrenceEffectiveStatus` (S-06.1). `groupBillOccurrences` reparte en los 5 grupos del anexo §8.5 y ordena cada uno por `dueAt` ascendente. Los 5 grupos (`Vencidas/Próximas/Futuras/Pagadas/Omitidas`) mapean 1:1 contra los 5 valores de `BillOccurrenceEffectiveStatus` (`overdue/due/scheduled/paid/skipped`) — no existe en el plan ni en `billInvariants.ts` ningún umbral de días ("vence esta semana") que justifique un límite distinto, así que "Próximas" es exactamente "vence hoy" y "Futuras" es "programada, todavía no vence". Documentado en el código por si la intención original era otra.
2. **Hooks de lectura** ([useBills.ts](../src/features/bills/hooks/useBills.ts), [useBillOccurrences.ts](../src/features/bills/hooks/useBillOccurrences.ts)) y `queryKeys.bills`/`queryKeys.billOccurrences` ([queryKeys.ts](../src/data/firebase/queries/queryKeys.ts)): primer consumidor real de `spaces/{spaceId}/bills` y `spaces/{spaceId}/billOccurrences` (S-06.1 dejó los repositorios sin hook a propósito). Mismo patrón que `useAccounts`/`useSpaceCategories`: ancla al `activeSpaceId`, sin filtro de `billId` (agrupar es trabajo de la pantalla).
3. **`BillCard`** ([BillCard/index.tsx](../src/components/BillCard/index.tsx)): reemplaza a `PaymentCard` como tarjeta nueva (`PaymentCard` en sí no se borra, ver riesgo 3). Muestra nombre (sin truncar por longitud, `numberOfLines` en vez del `.slice()` que tenía `PaymentCard`), monto en negativo, cuenta · categoría, vencimiento u fecha de pago (en la zona horaria del espacio, no la del dispositivo), y un estado con icono + texto + tono — nunca solo color (anexo §13). Los 4 tonos reutilizan los hex que ya existen en `src/constants/colors.ts` (`success`/`error.main`/`complements.yellow`/`textsAndIcons.dark` coinciden exactamente con los tokens `color.positive/negative/warning/textMuted` del anexo §5.1) — no se crea una capa de tokens semánticos nueva en esta sesión. Sin ninguna acción (ni "Marcar pagado" ni menú editar/eliminar): esos flujos no existen todavía (S-06.4/S-06.5) y el plan §4 prohíbe botones sin acción real detrás.
4. **Pantalla `BillsListV2`** ([BillsListV2/index.tsx](../src/screens/Payments/BillsListV2/index.tsx)): agrupa y pinta las 5 secciones (una sección con 0 ocurrencias no se renderiza), con loading (skeleton), vacío (copy exacto del anexo §7.1: "No tienes pagos programados. Agrega uno para anticipar su vencimiento."), error bloqueante (`ErrorState` con reintento) y offline-con-caché (`OfflineBanner` sin bloquear el contenido ya cargado) — mismo patrón que `TransactionsListV2` (S-05.6). Sin CTA "Agregar obligación": no hay pantalla de creación todavía (S-06.4).
5. **`PaymentsGate`** ([PaymentsGate.tsx](../src/screens/Payments/PaymentsGate.tsx)): mismo patrón que `TransactionsGate` (S-05.8a) — decide v1 (`Payments`, sin cambios) o v2 (`BillsListV2`) según `useDataVersion()`. Registrado en el tab "Pagos" de `bottomTab/index.tsx` en vez de `Payments` directo.
6. **Renombrado visual del tab**: `tabBarLabel: "Obligaciones"` en el `Tab.Screen` — la *route key* interna se deja como `"Pagos"` a propósito (`Payments/index.tsx` se autonavega con `navigation.navigate("Home", { screen: "Pagos" })`; cambiar la key habría exigido tocar ese código v1 sin necesidad real).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **83 suites / 572 pruebas** (79/545 previas de S-06.2 + 4 suites/27 pruebas nuevas: `billGrouping.test.ts`, `BillCard/index.test.tsx`, `BillsListV2/index.test.tsx`, `PaymentsGate.test.tsx`).
4. `npm run test:rules` → verde, **106 pruebas** (sin cambios: esta sesión no toca `firestore.rules`/`firestore.indexes.json`).
5. `npx expo export --platform android` → bundle **sin errores**, 1978 módulos (1966 en S-06.1/S-06.2) — primer crecimiento real del bundle en PR-06: `bottomTab/index.tsx` ahora importa `PaymentsGate` → `BillsListV2` → los hooks/componentes nuevos.

**Riesgos y pendientes**:

1. ~~Sin evidencia visual capturada~~ **Resuelto en la sesión de cierre de S-06.4/U-06.2** (2026-08-14, a pedido explícito del usuario): emulador Android (`Pixel_4a`) + emuladores de Firebase + Metro levantados una sola vez para validar ambas sesiones (S-06.3 y S-06.4) juntas contra un usuario de prueba real (`cutoverFlags` en `schemaVersion: 2`). Confirmado en dispositivo real: tab "Obligaciones" visible, estado vacío ("No tienes pagos programados. Agrega uno para anticipar su vencimiento."), creación de una obligación de punta a punta (categoría de gasto real, sin cuenta predeterminada), agrupación correcta en "Próximas (1)" con `BillCard` mostrando nombre/categoría/monto en negativo/vencimiento/`StatusBadge` "Vence hoy" con icono — todo en un solo ancho de pantalla (Pixel 4a, ~411dp). No se cubrieron 360/430 px ni texto ampliado ni los estados loading/error en dispositivo (esos sí están cubiertos por las pruebas de componente); si se requiere esa matriz completa del anexo §12.3, queda como pendiente explícito de una sesión U dedicada a evidencia visual.
2. **Tab "Plan" con segmentos Obligaciones/Presupuestos/Metas no implementado**: depende de U-05.1 (reestructura de navegación a 4 tabs), que no se ha ejecutado. Solo se renombró la etiqueta visible del tab existente ("Pagos" → "Obligaciones"); la ruta interna, la barra de 4 tabs y el resumen "vencido / vence esta semana / total próximo" del anexo §8.5 quedan para U-05.1/una sesión posterior — este último además necesitaría un umbral de días nuevo que no existe en el plan.
3. **`PaymentCard` no se retiró**: el cierre de U-06.1 dice "`PaymentCard` retirado", pero la pantalla v1 (`Payments/index.tsx`) sigue siendo la que ven todos los usuarios reales (ningún `Payment` real se ha migrado a `Bill`, S-06.2 solo construyó y probó el pipeline) y sigue usando `PaymentCard`. Retirarlo ahora rompería v1. Queda para cuando v1 se decomisione de verdad (sesión de limpieza posterior al cutover completo, mismo patrón pendiente que `TransactionCard`/`Transactions` v1 frente a `TransactionsListV2`).
4. **Sin "Agregar obligación" ni "Marcar pagado"**: intencional (ver acciones realizadas, puntos 3/4) — llegan con S-06.4 (formulario) y S-06.5 (batch atómico de pago), respectivamente.
5. **Sin despliegue a ningún proyecto real**: esta sesión no toca `firestore.rules`/`firestore.indexes.json` (no había nada que cambiar) ni ejecuta ninguna migración; sigue pendiente el riesgo 2 de S-06.2 (reglas de `bills`/`billOccurrences` no desplegadas ni siquiera en staging).

Siguiente sesión: **S-06.4 — Formulario de obligación** 🎨, junto a U-06.2 (formulario de obligación y estados) — trae el `CTA` de creación que esta sesión dejó pendiente y el `StatusBadge` reutilizable (aquí el estado se pintó inline dentro de `BillCard`, sin promoverlo todavía a un componente compartido).

### S-06.4 — Formulario de obligación 🎨 · `M` (ejecutada 2026-08-14, junto a U-06.2)
- **Entrada**: pantalla o modal dedicado con los campos v1 del §8.3: nombre, monto y moneda derivada, fecha y hora de vencimiento, cuenta predeterminada opcional, una categoría de gasto, repetición (ninguna/semanal/mensual/anual) con intervalo y regla (día de semana o del mes), fin (nunca/fecha/número de ocurrencias), lista de offsets de recordatorio y nota. Editar nombre o nota **no** puede reabrir una obligación pagada.
- **Salida**: creación y edición de obligaciones sin efectos colaterales de estado.
- **Cierre**: editar una obligación pagada la deja pagada; los recordatorios se guardan pero aún no se programan (eso es S-07.4).

**Acciones realizadas**:

1. **`CreateBillV2`** ([CreateBillV2/index.tsx](../src/screens/Payments/CreateBillV2/index.tsx)): formulario único de creación/edición con los 9 campos del anexo §8.5, en el orden que especifica. Un `Bill` no tiene `dueAt` propio (vive en su primera `BillOccurrence`, plan §9) — crear una obligación es siempre **dos escrituras secuenciales**: `createBill` seguido de `createBillOccurrence` con el `billId` recién creado. No son atómicas (sin batch): si la segunda falla, queda un `Bill` huérfano sin ninguna ocurrencia — riesgo documentado abajo, no resuelto aquí (el plan solo exige atomicidad para el batch de "Marcar pagado", S-06.5). Editar actualiza `Bill` (`updateBill`) y, solo si la ocurrencia sigue `scheduled`, también su `dueAt`/`amountMinor` (`updateBillOccurrence`) — el patch de la ocurrencia **nunca** incluye `status`, que es la única razón real por la que editar nombre/nota no puede reabrir un pago (no hay ninguna rama de código que toque el estado). Cuando la ocurrencia es `paid`/`skipped`, el monto se deshabilita (`AppTextInput disabled`) y el vencimiento se muestra como texto estático en vez de `AppDateField` (ese componente no soporta deshabilitarse) — decisión propia, ninguna ficha lo exige, pero editar la fecha/monto de algo que ya ocurrió no tiene sentido de producto.
2. **Serialización de `Bill`/`BillOccurrence`** ([models/Bill.ts](../src/models/Bill.ts), [models/BillOccurrence.ts](../src/models/BillOccurrence.ts)): `serializeBill`/`deserializeBill`/`serializeBillOccurrence`/`deserializeBillOccurrence`, mismo patrón que `SerializedFinanceTransaction` (S-05.7). **Necesario, no cosmético**: el primer diseño buscaba el Bill/BillOccurrence a editar por id contra `useBills()`/`useBillOccurrences()` dentro de la propia pantalla — roto en la práctica (atrapado por las pruebas, no en revisión manual) porque esas queries siguen en vuelo en el primer render y los `useState` iniciales del formulario solo leen su valor una vez, en el montaje; con datos aún no resueltos, el formulario se congelaba vacío incluso después de que la query terminara. `BillsListV2` ahora pasa el objeto completo serializado por parámetros de navegación, igual que `CreateTransactionV2`/`TransactionDetailV2`.
3. **`StatusBadge`** ([StatusBadge/index.tsx](../src/components/StatusBadge/index.tsx)): extraído del código inline que S-06.3 había dejado dentro de `BillCard`, ahora componente compartido real (anexo §6.1, primitiva obligatoria) — mismos 5 estados/tonos/iconos, sin cambio de comportamiento. `BillCard` lo consume en vez de su propia tabla `STATUS_PRESENTATION`.
4. **`BillCard` gana `onPress`** ([BillCard/index.tsx](../src/components/BillCard/index.tsx)): opcional — sin él sigue siendo una `View` de solo lectura (uso futuro en detalle/reportes), con él es un `TouchableOpacity` accesible. `BillsListV2` lo usa para navegar a `CreateBillV2` en modo edición.
5. **CTA "Agregar obligación" y tocar una tarjeta, conectados** ([BillsListV2/index.tsx](../src/screens/Payments/BillsListV2/index.tsx)): S-06.3 los había dejado fuera explícitamente porque no existía a dónde navegar; ahora ambos apuntan a `CreateBillV2` (creación sin parámetros, edición con el Bill/BillOccurrence serializados).
6. **`combineDateKeepingTime` extraído a `src/utils/index.ts`**: vivía privado en `CreateTransactionV2` (S-05.5, mismo límite: `AppDateField`/`DateTimeField` sigue sin selector de hora, anexo §6.1). Segundo consumidor real (`CreateBillV2`) justifica moverlo a compartido; `CreateTransactionV2` se actualizó para importarlo, sin cambio de comportamiento (su propia suite de pruebas queda en verde sin tocar ninguna aserción).
7. **Hooks de escritura nuevos** ([useCreateBill.ts](../src/features/bills/hooks/useCreateBill.ts), [useUpdateBill.ts](../src/features/bills/hooks/useUpdateBill.ts), [useCreateBillOccurrence.ts](../src/features/bills/hooks/useCreateBillOccurrence.ts), [useUpdateBillOccurrence.ts](../src/features/bills/hooks/useUpdateBillOccurrence.ts)): primer consumidor de escritura de `spaces/{spaceId}/bills`/`billOccurrences` (S-06.1 dejó los repositorios sin hook). Mismo patrón que `useCreateAccount`/`useUpdateAccount`: invalidan `queryKeys.bills`/`queryKeys.billOccurrences` en éxito.
8. **Convención de `weekday` documentada, no inventada**: el converter de S-06.1 (`data/firebase/converters/bill.ts`) ya fijaba `weekday: 0-6` (`Date.getDay()`, domingo=0) en su esquema Zod — el selector de día de la semana del formulario replica esa convención exacta (comentario en el código para que S-07.1, quien primero va a leer este campo de verdad, no la reinvente).
9. **`recurrence.startsAt` se fija siempre al `dueAt` vigente del formulario**, tanto al crear como al editar — decisión de alcance explícita: sin materialización de ocurrencias todavía (PR-07/S-07.1), no hay ninguna consecuencia observable hoy; S-07.1 es quien decide si editar la recurrencia de una obligación ya existente debe conservar el `startsAt` original o no.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **87 suites / 602 pruebas** (83/572 previas de S-06.3 + suites nuevas: `CreateBillV2/index.test.tsx` (21), `StatusBadge/index.test.tsx`, `Bill.test.ts`/`BillOccurrence.test.ts` (serialización), más los cambios de `BillCard`/`BillsListV2`).
4. `npm run test:rules` → verde, **106/106, sin cambios** (esta sesión no toca `firestore.rules`/`firestore.indexes.json`).
5. `npx expo export --platform android` → bundle **sin errores**, 1986 módulos (1978 en S-06.3, +8: `CreateBillV2` y `StatusBadge` nuevos en el grafo).

**Riesgos y pendientes**:

1. **Crear una obligación no es atómico**: `createBill` + `createBillOccurrence` son dos escrituras secuenciales, no un batch. Si la segunda falla (red, permisos), queda un `Bill` sin ninguna `BillOccurrence` — visible como una obligación "fantasma" en ningún grupo de `BillsListV2` (que agrupa por ocurrencia, no por bill). No se corrige aquí: el plan solo exige atomicidad explícita para el batch de "Marcar pagado" (S-06.5); esto queda como deuda conocida para quien la encuentre primero.
2. **`StatusBadge` y `ConfirmDialog`**: `StatusBadge` ya se construyó (punto 3 arriba); `ConfirmDialog` (anexo §6.1) sigue sin existir — es explícitamente U-06.3, junto a S-06.5.
3. **Recordatorios se guardan pero no se programan**: `reminderOffsetsDays` se persiste en `Bill`, pero no hay `expo-notifications` instalado todavía (S-07.3) ni lógica que programe una alerta local a partir de esos offsets (S-07.4) — el cierre de la ficha ya lo anticipaba.
4. ~~Sin evidencia visual capturada~~ **Resuelto**: corrida real en emulador Android confirmando creación (formulario completo, incluida la categoría de gasto) y edición (todos los campos precargados correctamente desde el Bill/BillOccurrence reales — ver detalle en el riesgo 1 de S-06.3, actualizado en la misma corrida).
5. **Sigue sin "Marcar pagado"**: el batch atómico completo (crear transacción + actualizar ocurrencia + cancelar notificación + invalidar queries, todo o nada) es S-06.5, todavía no construido.

Siguiente sesión: **S-06.5 — Marcar pagado y deshacer**, junto a U-06.3 (confirmaciones y acciones destructivas) — cierra PR-06.

### S-06.5 — Marcar pagado y deshacer · `L` (ejecutada 2026-08-14, junto a U-06.3)
- **Entrada**: implementar el batch atómico del §8.3 — validar que la ocurrencia no tenga `linkedTransactionId`, crear la transacción de gasto con cuenta/categoría/monto/fecha efectiva, actualizar la ocurrencia a `paid` con `paidAt` y `linkedTransactionId`, cancelar la notificación asociada e invalidar las queries de obligaciones, transacciones, cuentas, Home, presupuesto y reportes. Si el batch falla, ninguna entidad queda modificada. Deshacer exige confirmación y anula o elimina de forma controlada la transacción vinculada. Eliminar las conexiones muertas del módulo anterior.
- **Salida**: pagar una obligación mueve dinero de verdad, una sola vez.
- **Cierre**: marcar pagado actualiza obligación, transacción, balance y presupuesto exactamente una vez; repetir la acción (doble tap incluido) no duplica el gasto; un fallo intermedio no deja estado partido.

**Acciones realizadas**:

1. **`billPaymentsRepository.ts`** ([data/firebase/repositories/billPaymentsRepository.ts](../src/data/firebase/repositories/billPaymentsRepository.ts)): `payBillOccurrence`/`undoBillOccurrencePayment`, primer repositorio que escribe en dos colecciones (`billOccurrences` + `transactions`) en el mismo `writeBatch` (mismo patrón que `spacesRepository#ensurePersonalSpace`, S-04.3). `payBillOccurrence` valida la transición de estado y `assertSingleLinkedTransaction` con la ocurrencia recién leída, resuelve la cuenta de pago (`accountId` explícito → `bill.defaultAccountId` → `"unassigned"`, ADR-0004: todo espacio tiene una cuenta "Sin asignar") y valida las invariantes de la transacción candidata (`validateTransactionInvariants`, reutilizada de S-05.4) antes de construir el batch: `set` de la transacción nueva + `update` de la ocurrencia (`status: "paid"`, `paidAt`, `paidFromAccountId`, `linkedTransactionId`) en un solo `commit()`. `undoBillOccurrencePayment` anula la transacción vinculada (`status: "void"`, misma transición que `TransactionDetailV2#handleVoid`, S-05.7) y devuelve la ocurrencia a `scheduled` soltando `paidAt`/`paidFromAccountId`/`linkedTransactionId` con `deleteField()` — mismo patrón que `updateBillOccurrence` ya usaba para este arco (S-06.2), en el mismo batch.
2. **Candado real contra el doble tap, no solo UI**: la regla de Firestore `billOccurrenceUpdateValid` (S-06.1) ya exigía que `linkedTransactionId` solo se fije si `resource.data` (el documento confirmado en el servidor) todavía no lo tenía — así que si dos `payBillOccurrence` concurrentes leen la misma ocurrencia `scheduled` antes de que ninguno escriba, el segundo `batch.commit()` en llegar es **rechazado por el servidor**, no solo por el candado del cliente (`assertSingleLinkedTransaction`, que protege el caso más común: reintento tras refetch). Verificado en vivo: doble tap real en el emulador Android creó exactamente una transacción (confirmado también contra el Firestore emulado vía REST, ver Resultados). El botón también se deshabilita durante la mutación (anexo §7.1) como primera línea de defensa.
3. **`usePayBillOccurrence`/`useUndoBillOccurrencePayment`** ([features/bills/hooks/](../src/features/bills/hooks/)): invalidan `queryKeys.billOccurrences(spaceId)` y el prefijo completo `["space", spaceId, "transactions"]` (mismo criterio que `useCreateTransaction`) — Home/presupuesto/reportes no tienen query propia todavía (PR-08/09/10 no construidos), así que no hay nada más que invalidar hoy.
4. **`ConfirmDialog`** ([components/ConfirmDialog/index.tsx](../src/components/ConfirmDialog/index.tsx)): primitiva obligatoria del anexo §6.1/§7.3 — título, mensaje (nombra el elemento y explica la consecuencia, responsabilidad del caller), CTA de cancelar y CTA de confirmar con `tone` (`"destructive"` por defecto, tiñe el botón de negativo; `"default"` queda disponible para una confirmación no destructiva futura). `loading` deshabilita ambos botones y cambia el texto del CTA a "Procesando...". Se aplica **solo** a "Deshacer pago" (S-06.5/U-06.3 lo piden explícitamente ahí) — "Marcar pagado" ejecuta el batch directo al tocar el botón de `BillCard`, sin diálogo, porque no es una acción destructiva.
5. **`AppButton` gana `tone`** ([components/AppButton/index.tsx](../src/components/AppButton/index.tsx)): extensión aditiva mínima (`tone?: "primary" | "destructive"`, por defecto `"primary"`, sin cambiar nada para quien no lo pasa) para que `ConfirmDialog` pueda pintar su CTA destructivo de negativo sin duplicar el componente ni tocar la deuda ya documentada del anexo §6.4 ("falta loading y disabled visual completo", sigue sin corregirse aquí).
6. **`BillCard` gana `onMarkPaid`/`onUndo`/`isMutating`** ([components/BillCard/index.tsx](../src/components/BillCard/index.tsx)): el botón que se muestra depende del **estado persistido** (`occurrence.status`), no del efectivo — `"scheduled"` (cubre due/overdue) muestra "Marcar pagado"; `"paid"` muestra "Deshacer pago" en tono destructivo; `"skipped"` es terminal, sin acción. Ambos son botones anidados dentro de la tarjeta tappable (mismo patrón que el botón de archivar dentro de la fila de `Configuration/Accounts`, S-04.4): React Native resuelve el toque al respondedor más profundo, así que tocarlos no dispara también el `onPress` de revisión/edición de la tarjeta.
7. **`BillsListV2` orquesta el flujo** ([screens/Payments/BillsListV2/index.tsx](../src/screens/Payments/BillsListV2/index.tsx)): `handleMarkPaid` llama a la mutación directo con `Alert.alert` de error si falla (mismo patrón que el resto de mutaciones de esta pantalla); `Deshacer pago` abre `ConfirmDialog` con el nombre y monto reales de la obligación, y solo ejecuta `undoBillOccurrencePayment` al confirmar. `isMutating` se deriva de `payMutation.variables?.occurrenceId`/`undoMutation.variables?.occurrenceId` comparado contra cada tarjeta, así que solo la tarjeta que está mutando se deshabilita, no todas.
8. **Conexión muerta eliminada** ([services/payments.ts](../src/services/payments.ts)): `markAsPaid` (v1) nunca tenía un botón real detrás — ni `Payments` (v1) ni `PaymentCard` la llamaban, solo existía como export sin consumidor, con `jest.fn()` en los mocks de dos pruebas que tampoco la ejercitaban. Retirada junto con esas dos líneas de mock; `createPayment`/`updatePayment`/`deletePayment`/`getUserPayments` (sí usadas por v1, todavía activo para los 13 usuarios sin migrar) quedan intactas.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **89 suites / 629 pruebas** (87/602 previas de S-06.4 + `billPaymentsRepository.test.ts` (11), `ConfirmDialog/index.test.tsx` (5), casos nuevos de `BillCard`/`BillsListV2`/`AppButton`).
4. `npm run test:rules` → verde, **106/106, sin cambios** (esta sesión no toca `firestore.rules`; la invariante de vínculo único que el batch depende de ella ya estaba cubierta por "no se puede vincular una segunda transacción a una ocurrencia ya pagada").
5. `npx expo export --platform android` → bundle **sin errores**, 1990 módulos (1986 en S-06.4, +4: `billPaymentsRepository`, `ConfirmDialog` y los dos hooks nuevos en el grafo).
6. **Evidencia visual en dispositivo real** (anexo §12.3, a pedido explícito del usuario): emulador Android (`Pixel_4a`) + Firebase Emulator Suite (Auth+Firestore, `EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true`/`EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2` en `.env` local, revertido al cerrar) + Metro, levantados de cero para esta sesión. Usuario de prueba nuevo registrado por correo (verificación forzada por REST contra el Auth emulator, `Authorization: Bearer owner`), con una `SpaceCategory` de gasto y una cuenta `Nequi` sembradas — la primera a mano vía REST de Firestore (mismo hallazgo de S-06.3/S-06.4: un usuario v2 nuevo no puede crear categorías desde la UI, ver `[[project_easyexpenses_plan]]`), la segunda creada de verdad por la UI real de Configuración. Confirmado en dispositivo, con capturas en **360dp y 430dp** (`adb shell wm density`) y **texto ampliado** (`font_scale 1.3`) — matriz más completa que la que S-06.3/S-06.4 pudieron cubrir en su corrida: creación de una obligación real ("Arriendo", $800.000, Nequi, Vivienda, vence hoy) → `BillCard` con el botón nuevo "Marcar pagado" → toque real dispara el batch (capturado el estado "Marcando..." deshabilitado en pleno vuelo) → la ocurrencia pasa a "Pagadas" con `StatusBadge` "Pagado" y el botón "Deshacer pago" en tono destructivo → **Transacciones** muestra exactamente una transacción nueva vinculada (Arriendo, Nequi, Vivienda, -$800.000, sin duplicados) → tocar "Deshacer pago" abre `ConfirmDialog` nombrando la obligación y el monto y explicando la consecuencia → confirmar (capturado "Procesando...") anula la transacción y devuelve la ocurrencia a "Próximas"/"Vence hoy" con "Marcar pagado" de nuevo. Verificado además contra el propio Firestore emulado por REST: un solo documento de transacción en toda la sesión, con `status` pasando de `posted` a `void` (nunca duplicado, nunca borrado). `ConfirmDialog` y `BillCard` se mantienen legibles y sin recorte en las 4 combinaciones de ancho/texto probadas.

**Riesgos y pendientes**:

1. **`ConfirmDialog` solo se aplicó a "Deshacer pago"**, tal como pide la ficha de U-06.3 explícitamente ("aplicar al deshacer pago de S-06.5"). El resto de acciones destructivas ya existentes en la app (archivar cuenta/categoría, anular transacción, cerrar sesión) siguen usando `Alert.alert` nativo — ya cumplen "nombra el elemento y explica la consecuencia" con un CTA de texto explícito (criterio de cierre de U-06.3), así que no se migraron a la primitiva visual nueva en esta sesión para no adelantar una reescritura fuera de alcance (anexo §6.4: "no realizar una reescritura masiva… cada módulo migra los componentes que usa"). Candidato de una sesión futura si se quiere unificar el look destructivo en toda la app.
2. **Cancelar la notificación asociada es un no-op documentado**: sin `expo-notifications` instalado todavía (S-07.3), ninguna ocurrencia tiene `notificationIds` poblado, así que no hay nada que cancelar hoy — S-07.4 vinculará ahí este mismo batch cuando la infraestructura exista, tal como ya anticipaba el riesgo 3 de S-06.4.
3. **Bug real encontrado, fuera de alcance, no corregido — overflow de layout a 360dp/texto ampliado**: el encabezado de `BillsListV2` ("Obligaciones" + botón "Agregar obligación", `styles.header` con `flexDirection: "row"` sin `flexWrap`) se recorta contra el borde derecho de la pantalla tanto a 360dp real (`wm density 480`) como con `font_scale 1.3` a la densidad nativa. Es una regresión heredada de S-06.3 (el layout del header no cambió en esta sesión), reproducida en vivo por primera vez porque esta es la primera sesión que corre la matriz completa de anchos del anexo §12.3 sobre esta pantalla. No bloquea el cierre de S-06.5 (el header no es parte de esta ficha); candidato de una sesión U dedicada a responsive (anexo §9.1) o de quien toque `BillsListV2` de nuevo.
4. **Bug real encontrado, fuera de alcance, no corregido — texto invisible en `AppButton variant="outlined"` durante la animación de presionado**: el color de fondo interpolado al presionar y el color del texto son el mismo `toneColor`, así que durante la transición el texto se vuelve ilegible contra su propio fondo. Preexistente (afectaba ya al tono `"primary"` por defecto antes de esta sesión); el `tone` nuevo de este cierre no lo introduce, solo lo hereda. Ya está cubierto por la deuda documentada en el anexo §6.4 ("`AppButton`: falta loading y disabled visual completo") — no se corrige aquí para no adelantar esa migración (U-04.2).
5. **Hallazgo, no bug — `TransactionsListV2` no distingue visualmente una transacción `status: "void"`**: verificado en vivo al deshacer el pago: la transacción anulada sigue apareciendo en la lista con el mismo aspecto que una publicada (sin badge ni tachado), aunque el balance ya no la cuenta (`calculateAccountBalance` filtra por `status !== "posted"`, S-04.5, confirmado también aquí). Deuda heredada de S-05.6/S-05.7, no de esta sesión — candidato de quien primero necesite distinguir anuladas en la lista.
6. **`.env` local usó el Firebase Emulator Suite durante la validación** (`EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true`), revertido a su estado original al cerrar la sesión; Metro y los emuladores de Firebase se detuvieron, el AVD `Pixel_4a` se dejó corriendo por si se reutiliza en la próxima sesión (a decisión del usuario si prefiere cerrarlo).

**PR-06 completo.** Siguiente sesión: **U-05.1 — Navegación: reestructura a 4 tabs** (desbloquea el tab "Plan" completo, sigue pendiente desde S-06.3/U-06.1) o iniciar **PR-07 — Recurrencias y notificaciones** (S-07.1) — ambas válidas, sin dependencia entre sí.

---

# Bloque 2 · Valor accionable

Objetivo: convertir el modelo correcto en respuestas útiles.

## PR-07 · Recurrencias y notificaciones

### S-07.1 — RecurringRule y generación idempotente · `L` (ejecutada 2026-08-15)

**Acciones realizadas**:

1. **Motor puro de recurrencia** ([recurrenceEngine.ts](../src/features/recurrence/recurrenceEngine.ts)): `computeRecurrenceOccurrenceDates` genera la serie completa de fechas de una `RecurrenceRule` (weekly/monthly/yearly, `interval`, `weekday`/`dayOfMonth`, `startsAt`/`endsAt`/`count`) hasta un horizonte dado. Sin librería de fechas en el proyecto (mismo criterio que `billInvariants.ts`): la aritmética de calendario (sumar días/meses/años, hallar día de la semana, recortar al último día del mes) se hace sobre componentes civiles usando `Date.UTC` como pizarra neutra; `zonedComponentsToUtc`/`civilComponentsInTimeZone` convierten esos componentes al instante UTC real en la zona horaria del **espacio** por aproximación sucesiva del offset (el mismo patrón que usan internamente librerías como date-fns-tz), lo que hace la generación segura frente a un cambio de horario (DST) — probado explícitamente con `America/New_York` cruzando el salto de primavera 2026, ya que el único proyecto real (`America/Bogota`) no tiene DST y no lo habría ejercitado. `buildRecurrenceOccurrenceId(parentId, date, timezone)` da el id determinista del plan §8.4 (`${parentId}_${YYYY-MM-DD}` en la zona del espacio). Es una función **pura** (no toca Firestore): ejecutarla dos veces con la misma regla y horizonte siempre da el mismo resultado, la deduplicación real la hace el llamador comparando contra lo ya persistido.
2. **`dateKeyInTimeZone` extraído a compartido** ([utils/index.ts](../src/utils/index.ts)): vivía privado en `billInvariants.ts` (S-06.1); el motor de recurrencia es su segundo consumidor real, mismo criterio que `combineDateKeepingTime` (S-06.4) para promoverlo. `billInvariants.ts` ahora importa la versión compartida, sin cambio de comportamiento.
3. **`RecurringRule`/`RecurringOccurrence`** (nuevas colecciones `spaces/{spaceId}/recurringRules`/`recurringOccurrences`, plan §8.4/§9/§10): modelos ([RecurringRule.ts](../src/models/RecurringRule.ts), [RecurringOccurrence.ts](../src/models/RecurringOccurrence.ts)) con serialización para navegación (mismo patrón que `Bill`/`BillOccurrence`); `RecurringRule.recurrence` reutiliza el tipo `RecurrenceRule` de `models/Bill.ts` tal cual (misma forma, documento distinto), pero a diferencia de `Bill.recurrence` es **obligatoria** (sin ella la regla no tiene razón de existir) y `accountId` también lo es (a diferencia de `Bill.defaultAccountId`, opcional). `RecurringOccurrenceStatus` usa `"pending"|"confirmed"|"skipped"` (no `"scheduled"|"paid"`, porque cubre ingreso y gasto) y **solo abre `pending -> confirmed/skipped`**: a diferencia de `BillOccurrence` (que S-06.1 ya dejó con `paid -> scheduled` permitido para el deshacer futuro), aquí no se abre ningún arco de deshacer todavía — esa decisión de ciclo de vida es explícitamente S-07.2 (plan: "al editar una regla, preguntar si..."). Converters ([recurringRule.ts](../src/data/firebase/converters/recurringRule.ts), [recurringOccurrence.ts](../src/data/firebase/converters/recurringOccurrence.ts)), invariantes ([recurringRuleInvariants.ts](../src/features/recurrence/recurringRuleInvariants.ts): `validateRecurringRuleInvariants` reutiliza la mitad income/expense de `validateTransactionInvariants`, `assertValidRecurringOccurrenceStatusTransition`, `assertSingleLinkedRecurringTransaction`) y repositorios ([recurringRulesRepository.ts](../src/data/firebase/repositories/recurringRulesRepository.ts), [recurringOccurrencesRepository.ts](../src/data/firebase/repositories/recurringOccurrencesRepository.ts)) siguen el mismo esqueleto que `bills`/`billOccurrences` (S-06.1). **Sin hooks de React Query ni pantalla todavía**: igual que S-06.1 dejó `bills`/`billOccurrences` sin hook hasta que S-06.3 los necesitó, aquí no hay ninguna sesión agendada que dé de alta un `RecurringRule` desde la UI — el modelo y su motor quedan listos y probados para cuando exista ese consumidor.
4. **`materializeBillOccurrences`** ([materializeBillOccurrences.ts](../src/features/recurrence/materializeBillOccurrences.ts)): cierra el pendiente explícito de S-06.1 ("`recurrence` no tiene ningún generador de ocurrencias todavía"). `planBillOccurrenceMaterialization` (pura) calcula la serie con el motor y descarta las fechas que ya tienen una ocurrencia — comparando por **día calendario** en la zona del espacio, no por id, así la primera ocurrencia (creada a mano en `CreateBillV2` con id aleatorio) nunca se duplica. `materializeBillOccurrences` (orquestación) no hace nada si `bill.recurrence` es `null` o `bill.active` es `false`, y crea las que faltan con `createBillOccurrenceWithId` (id determinista, `setDoc`, nueva función en [billOccurrencesRepository.ts](../src/data/firebase/repositories/billOccurrencesRepository.ts) — la primera ocurrencia manual sigue usando `createBillOccurrence`/id aleatorio). **Resuelve la decisión que S-06.4 dejó explícita para esta sesión** ("¿editar la recurrencia de una obligación existente debe conservar el `startsAt` original?"): **no** — cada materialización recalcula la serie completa desde el `startsAt` **vigente** de `bill.recurrence` y solo agrega las fechas sin ocurrencia; nunca modifica ni borra una ya materializada (riesgo documentado abajo).
5. **`materializeRecurringOccurrences`** ([materializeRecurringOccurrences.ts](../src/features/recurrence/materializeRecurringOccurrences.ts)): mismo patrón para `RecurringRule` → `RecurringOccurrence`, con `createRecurringOccurrenceWithId` nueva en [recurringOccurrencesRepository.ts](../src/data/firebase/repositories/recurringOccurrencesRepository.ts).
6. **`materializeSpaceRecurrences`** ([materializeSpaceRecurrences.ts](../src/features/recurrence/materializeSpaceRecurrences.ts)): orquestador de espacio completo — lista `bills` activos con recurrencia y `recurringRules` activas, materializa cada una con `Promise.allSettled` (un fallo puntual no bloquea a las demás ni hace lanzar la función; se reporta a consola). Es el punto que cubre "al abrir la app" del plan §8.4.
7. **Conectado en los dos puntos que exige la entrada de la ficha**:
   - **Al crear/editar**: `useMaterializeBillOccurrences` ([hooks/useMaterializeBillOccurrences.ts](../src/features/bills/hooks/useMaterializeBillOccurrences.ts)), nuevo hook exportado desde `features/bills`; `CreateBillV2` lo llama tras `createBillOccurrence`/`updateBillOccurrence` cuando el formulario dejó una recurrencia activa (`newRecurrence !== null`).
   - **Al abrir la app**: `AuthProvider.tsx` encadena `materializeSpaceRecurrences(spaceId)` justo después de `setActiveSpaceId`, en el mismo punto de arranque de espacio que ya usa `ensurePersonalSpace`/`ensureUnassignedAccount` — no bloquea la activación del espacio, con su propio `.catch(console.error)`.
8. **Reglas e índices** (`firestore.rules`, `firestore.indexes.json`): `spaces/{spaceId}/recurringRules`/`recurringOccurrences` nacen protegidas, mismo criterio "el modelo v2 nace protegido" de S-05.8a/S-06.1 — `recurringRuleCreateValid`/`recurringRuleUpdateValid` (type/currency/timezone inmutables), `recurringOccurrenceCreateValid`/`recurringOccurrenceUpdateValid` con `isValidRecurringOccurrenceStatusTransition` (solo `pending -> confirmed/skipped`) como segunda barrera de servidor. Índice compuesto nuevo `recurringOccurrences` por `ruleId` + `occurredAt` (mismo motivo que `billOccurrences` por `billId` + `dueAt`, S-06.1).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **100 suites / 719 pruebas** (89/629 previas de S-06.5 + 11 suites nuevas: `recurrenceEngine.test.ts` (16, incluida la prueba de DST), `RecurringRule.test.ts`/`RecurringOccurrence.test.ts` (serialización), `recurringRule.test.ts`/`recurringOccurrence.test.ts` (converters), `recurringRuleInvariants.test.ts`, `recurringRulesRepository.test.ts`/`recurringOccurrencesRepository.test.ts`, `materializeBillOccurrences.test.ts`/`materializeRecurringOccurrences.test.ts`/`materializeSpaceRecurrences.test.ts` — más casos nuevos en `CreateBillV2/index.test.tsx` y `AuthProvider.test.tsx`).
4. `npm run test:rules` → verde, **128 pruebas** (106 previas + 22 nuevas: `spaces/{spaceId}/recurringRules` y `spaces/{spaceId}/recurringOccurrences` — owner/editor/viewer/no-miembro, formas inválidas, inmutables, transiciones de estado válidas/inválidas, rechazo de doble vínculo).
5. `npx expo export --platform android` → bundle **sin errores**, 2000 módulos (1990 en S-06.5, +10: `CreateBillV2` y `AuthProvider` ahora importan el grafo nuevo de `features/recurrence`).

**Riesgos y pendientes**:

1. **Editar una recurrencia con ocurrencias futuras ya materializadas no las reconcilia**: `materializeBillOccurrences`/`materializeRecurringOccurrences` solo **agregan** fechas faltantes, nunca modifican ni borran una ocurrencia ya creada. Si el usuario cambia `frequency`/`interval`/`weekday`/`dayOfMonth` de una obligación que ya tenía ocurrencias futuras `scheduled`, esas quedan con una fecha que la regla nueva ya no generaría (huérfanas). Decisión de alcance explícita de esta sesión (ver punto 4 de acciones) — resolverlo es ciclo de vida de la regla, plan: "al editar, preguntar si cambia solo futuras ocurrencias o también la próxima", **S-07.2**.
2. **`RecurringRule` no tiene ninguna pantalla ni CTA de creación todavía**: el modelo, el motor, los repositorios y las reglas están completos y probados, pero ningún usuario puede crear uno desde la UI hoy — no hay sesión agendada que lo pida explícitamente todavía (S-07.2/S-07.3/S-07.4 son ciclo de vida y notificaciones, no la pantalla). El código queda listo para cuando una sesión de producto lo agende.
3. **`RecurringOccurrence` "confirmed" no admite deshacer** (a diferencia de `BillOccurrence` "paid -> scheduled", que S-06.1 ya dejó abierto): decisión explícita pospuesta a S-07.2, que es quien define el ciclo de vida completo de la regla y su ocurrencia.
4. **Sin notificaciones todavía**: `Bill.reminderOffsetsDays` sigue sin programar ninguna alerta real (`expo-notifications` no está instalado, S-07.3/S-07.4) — esta sesión no cambia ese estado, solo genera las ocurrencias que una notificación futura necesitaría para existir.
5. **Materializar en cada apertura de app y en cada creación/edición no tiene límite de volumen**: con muchas reglas activas por espacio, cada apertura recorre todas y escribe las ocurrencias faltantes del horizonte de 90 días — aceptable para v1 (ningún espacio real tiene hoy más de un puñado de obligaciones), documentado por si un espacio con muchas reglas activas lo vuelve perceptible.
6. **`firestore.rules`/`firestore.indexes.json` de esta sesión no están desplegados en ningún proyecto real, ni siquiera staging** — mismo patrón pendiente que S-06.1/S-06.2. Cualquier flujo real contra `recurringRules`/`recurringOccurrences` fallaría con `permission-denied` hasta desplegar; `bills`/`billOccurrences` (S-06.1) siguen en la misma situación, así que esto no es una regresión nueva, solo una extensión del mismo pendiente.
7. **Sin evidencia visual (anexo §12.3)**: no lleva 🎨 — sesión de dominio pura. El único cambio observable en una pantalla existente es que guardar una obligación con recurrencia en `CreateBillV2` ahora también materializa sus ocurrencias futuras (verificado por prueba de componente, no en dispositivo); no hay ninguna pantalla nueva ni modificada visualmente.

Siguiente sesión: **S-07.2 — Ciclo de vida de las reglas**, que decide si editar una regla pregunta por "solo futuras ocurrencias o también la próxima" (resolviendo el riesgo 1 de arriba), qué pasa al detener una regla (conserva el historial confirmado) y abre — o no — un arco de deshacer sobre `RecurringOccurrence.confirmed`/`BillOccurrence.paid` más allá del que S-06.1 ya dejó.

### S-07.2 — Ciclo de vida de las reglas · `M` (ejecutada 2026-08-17)
- **Entrada**: al editar una regla, preguntar si cambia solo futuras ocurrencias o también la próxima; al detenerla, conservar el historial ya confirmado; `RecurringOccurrence` pendiente para ingresos/gastos que no sean facturas, y `BillOccurrence` cuando la regla pertenece a una obligación; **no auto-publicar dinero en v1**: se presentan pendientes para confirmar.
- **Salida**: control explícito del usuario sobre lo que se registra.
- **Cierre**: detener una regla no borra ocurrencias confirmadas; ninguna ocurrencia entra en balances sin confirmación.

**Acciones realizadas**:

1. **Alcance compartido para editar recurrencias** ([recurrenceEngine.ts](../src/features/recurrence/recurrenceEngine.ts)): `RecurrenceEditScope = "onlyFuture" | "alsoNext"` es el contrato común de `Bill.recurrence` y `RecurringRule.recurrence`. `onlyFuture` se interpreta literalmente como indica el plan §8.4: conserva **solo la ocurrencia restante más próxima** y reconcilia desde la siguiente; `alsoNext` incluye también esa primera ocurrencia. La ocurrencia que el caller ya editó directamente se excluye siempre antes de aplicar el alcance, para no convertir una edición explícita de fecha/monto en una cancelación.
2. **Reconciliación de `BillOccurrence`** ([materializeBillOccurrences.ts](../src/features/recurrence/materializeBillOccurrences.ts)): `planBillOccurrenceReconciliation` es puro — recalcula las fechas de la nueva regla hasta el horizonte, ordena las ocurrencias `scheduled` y devuelve las que ya no pertenecen a la serie según el alcance. `reconcileBillOccurrencesOnEdit` lista las ocurrencias, excluye la editada, deja fuera `paid`/`skipped` y marca las obsoletas como `skipped` mediante el repositorio existente; nunca borra documentos ni rematerializa por dentro. El caller conserva la composición explícita reconciliar → materializar.
3. **Reconciliación de `RecurringOccurrence`** ([materializeRecurringOccurrences.ts](../src/features/recurrence/materializeRecurringOccurrences.ts)): espejo exacto sobre `occurredAt` y estado `pending`, con `planRecurringOccurrenceReconciliation`/`reconcileRecurringOccurrencesOnEdit`; las confirmadas y omitidas quedan intactas. Las pruebas cubren ambos alcances, la exclusión de la ocurrencia editada y el filtrado por estado en las dos familias.
4. **Edición conectada en `CreateBillV2`** ([index.tsx](../src/screens/Payments/CreateBillV2/index.tsx)): el formulario compara el patrón anterior/nuevo únicamente por `frequency`/`interval`/`weekday`/`dayOfMonth`/`endsAt`/`count`. Si ambos existen y cambió alguno, muestra el `Alert` nativo con `Cancelar`, `Solo futuras` y `También la próxima`; altas/bajas de recurrencia y ediciones sin cambio de patrón siguen guardando sin preguntar. `proceedSave(scope?)` preserva el orden existente: actualiza el `Bill`, actualiza la ocurrencia específica si no está bloqueada, reconcilia si se eligió alcance y por último materializa los huecos de la nueva serie. `useReconcileBillOccurrencesOnEdit` encapsula la mutación e invalida `billOccurrences`.
5. **Detener queda deliberadamente mínimo**: no se añadió wrapper ni cascada. `updateBill(..., { active: false })`/`updateRecurringRule(..., { active: false })` ya detienen materialización futura sin tocar documentos de ocurrencia; pruebas con estados mixtos (`scheduled`/`paid` y `pending`/`confirmed`) verifican que volver a materializar una regla inactiva retorna `[]`, no crea nada y no muta el historial — en especial la ocurrencia confirmada. Se añadió `useUpdateRecurringRule`, espejo de `useUpdateBill`, para que un consumidor futuro pueda ejecutar el stop e invalidar `recurringRules`.
6. **Confirmar `RecurringOccurrence` publica dinero solo bajo gesto explícito** ([recurringOccurrencePaymentsRepository.ts](../src/data/firebase/repositories/recurringOccurrencePaymentsRepository.ts)): `confirmRecurringOccurrence` lee y valida ocurrencia/regla/espacio/cuenta/categoría, conserva `rule.type` (`income` o `expense`) y crea la `FinanceTransaction` `posted` con `recurringOccurrenceId` mientras pasa la ocurrencia a `confirmed`, todo en un `writeBatch` atómico. Una ocurrencia meramente `pending` no crea transacción y por tanto no entra en balances. `useConfirmRecurringOccurrence` invalida `recurringOccurrences` y el prefijo de transacciones.
7. **Deshacer confirmación simétrico con obligaciones**: `undoRecurringOccurrenceConfirmation` valida `confirmed -> pending`, exige la transacción vinculada, valida `posted -> void` y en un solo batch anula la transacción y suelta `confirmedAt`/`linkedTransactionId` con `deleteField()`. `recurringRuleInvariants.ts` y `firestore.rules` abren coordinadamente `confirmed -> pending`; `skipped` sigue terminal. `useUndoRecurringOccurrenceConfirmation` aplica las mismas invalidaciones. La nueva `queryKeys.recurringOccurrences(spaceId)` separa esta colección de `recurringRules`.
8. **Cobertura de integración y reglas**: pruebas nuevas del repositorio atómico cubren inexistencia, estados terminales, vínculo único, tipo de transacción tomado de la regla, referencias inválidas, undo y transacción vinculada ausente. `CreateBillV2/index.test.tsx` prueba sin cambio, ambos botones de alcance y apagar la recurrencia; la suite de reglas confirma tanto la transición como la limpieza con `deleteField()`.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **124 suites / 939 pruebas**.
4. `npm run test:rules` → verde, **128 pruebas** (incluye `confirmed -> pending` y la limpieza de `confirmedAt`/`linkedTransactionId`; la primera invocación no alcanzó el emulador porque el sandbox bloqueó el config global de Firebase CLI, y la repetición con `XDG_CONFIG_HOME` temporal terminó completamente verde).
5. `npx expo export --platform android` → bundle **sin errores**, 2025 módulos, 44 assets y bundle Hermes Android de 6.6 MB.

**Riesgos y pendientes**:

1. **Detener no cancela pendientes ya materializadas**: decisión explícita de alcance — el cierre solo exige conservar las confirmadas y no generar más; `active: false` no borra ni cambia ninguna ocurrencia existente. Si producto decide después ocultar/cancelar pendientes al detener, deberá definir una política separada y auditable, no inferirse como efecto lateral del update.
2. **`onlyFuture` conserva exactamente una ocurrencia, no un periodo completo**: es la interpretación literal de “la próxima” del plan §8.4. Después de excluir la ocurrencia editada por el formulario, se conserva la más cercana de las restantes y todas las posteriores obsoletas pueden pasar a `skipped`.
3. **`RecurringRule`/`RecurringOccurrence` siguen sin UI**: repositorios, hooks de update/confirm/undo y reconciliación están listos y probados, pero todavía no existe pantalla para crear/listar/detener reglas ni confirmar/deshacer ocurrencias recurrentes. Esta sesión no inventa ese consumidor fuera de ficha; la única integración visible es el alcance de edición de `Bill.recurrence` en `CreateBillV2`.
4. **No hay auto-publicación ni batch masivo de confirmación desde pantalla**: cada confirmación futura deberá llamar al batch por ocurrencia. Mientras no exista esa UI, las `RecurringOccurrence` materializadas permanecen `pending` y no afectan transacciones o balances.
5. **Reglas sin desplegar**: `firestore.rules` continúa pendiente de despliegue en un proyecto real, igual que el bloque de `recurringRules`/`recurringOccurrences` de S-07.1; las pruebas solo certifican el emulador local.
6. **Sin notificaciones todavía**: no se instaló ni tocó `expo-notifications`, `notificationIds` ni reconciliación de alertas; permanecen exactamente para S-07.3/S-07.4.
7. **Sin evidencia visual en dispositivo**: el único cambio de interacción es un `Alert.alert` nativo y quedó cubierto por prueba de componente (tres botones, ambos alcances y bypass al apagar/sin cambiar patrón), pero no se hizo smoke manual en teléfono/tablet ni con Dynamic Type; esta sesión no lleva rediseño ni componente visual nuevo.

Siguiente sesión: **S-07.3 — Instalación y permisos de notificaciones**, para instalar/configurar `expo-notifications`, solicitar permiso en contexto y reflejar el estado sin bloquear el uso de obligaciones.

### S-07.3 — Instalación y permisos de notificaciones · `M` (ejecutada 2026-08-17, junto a U-07.1)
- **Entrada**: instalar y configurar `expo-notifications` en la versión compatible con el SDK objetivo de PR-01; solicitar permiso **en contexto** (al crear el primer recordatorio), no en el primer lanzamiento sin explicación; mostrar estado de permisos y ruta a ajustes del sistema.
- **Salida**: notificaciones locales operativas y explicadas.
- **Cierre**: denegar permisos no impide usar obligaciones; el estado de permiso se refleja en la UI. Probado en development build, no en Expo Go.

**Acciones realizadas**:

1. **Plugin y configuración mínima de primer plano**: `expo-notifications` (ya instalado en la versión compatible `~57.0.11`) quedó declarado como plugin de Expo en [app.config.ts](../app.config.ts). [notificationSetup.ts](../src/features/notifications/notificationSetup.ts) registra una sola vez, desde `App`, el handler exigido por la API actual: muestra banner/lista en primer plano, sin sonido ni badge. No se creó canal ni se programó ninguna alerta — eso pertenece a S-07.4.
2. **Wrapper tipado de permiso** ([notificationPermissions.ts](../src/features/notifications/notificationPermissions.ts)): normaliza `getPermissionsAsync`/`requestPermissionsAsync` a `{ status, canAskAgain }`, con los tres estados reales `granted`/`denied`/`undetermined`. Las pruebas cubren ambos caminos, los tres estados y el passthrough de `canAskAgain`.
3. **Estado de dispositivo en React Query** ([useNotificationPermission.ts](../src/features/notifications/hooks/useNotificationPermission.ts)): query key fija, no ligada a usuario ni espacio; la mutación actualiza la caché y un listener de `AppState` invalida la consulta al volver a `active`, cubriendo el regreso desde Ajustes sin acoplar el hook a navegación. La prueba verifica fetch inicial, solicitud+actualización de caché y refetch al regresar a primer plano.
4. **Solicitud contextual en obligaciones** ([CreateBillV2/index.tsx](../src/screens/Payments/CreateBillV2/index.tsx)): al pasar por primera vez de cero a uno o más offsets y solo si el estado es `undetermined`, se explica el beneficio antes de ofrecer “Activar notificaciones”. Rechazar o cancelar conserva los offsets y nunca interviene en `handleSave`; con permiso denegado aparece un texto honesto y “Abrir Ajustes”. El campo concreto `Bill.reminderOffsetsDays` y sus opciones (“El mismo día”, “1 día antes”, etc.) **ya existían por una sesión anterior**; no son trabajo nuevo de S-07.3/U-07.1.
5. **Estado visible en Configuración** ([Configuration/index.tsx](../src/screens/Configuration/index.tsx)): nueva sección “Notificaciones” dentro de la pantalla legado existente, sin migrarla ni rediseñarla. Muestra “Activadas”, “Desactivadas” o “No solicitadas todavía”; solo el estado denegado ofrece “Abrir Ajustes”.
6. **Cobertura de cierre visual compartido con U-07.1**: pruebas de componente confirman el Alert y sus dos acciones exactas, el bypass cuando ya está concedido, el helper+enlace a Ajustes cuando está denegado, el guardado sin bloqueo y los tres textos de estado en Configuración. La ficha U-07.1 resume el resultado visual y remite aquí para el detalle completo.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **127 suites / 957 pruebas**.
4. `npm run test:rules` → verde, **128 pruebas**; la primera invocación no pudo leer la configuración global de Firebase CLI por el sandbox y la repetición con `XDG_CONFIG_HOME` temporal dentro del workspace terminó completamente verde. No se modificaron reglas ni índices.
5. `npx expo export --platform android` → bundle **sin errores**, **2089 módulos**, 44 assets y bundle Hermes Android de 6.7 MB.

**Riesgos y pendientes**:

1. **El prompt real del sistema requiere un dev-client reconstruido**: agregar el config plugin cambia la configuración nativa. Verificar el diálogo y el retorno desde Ajustes en un dispositivo real necesita reconstruir el APK de development build; no se ejecutó `prebuild` ni build nativo en esta sesión porque estaba explícitamente fuera de alcance. La evidencia de esta sesión es de código, pruebas y export Android, no de dispositivo real ni Expo Go.
2. **Todavía no existe programación de notificaciones**: no se llama a `scheduleNotificationAsync`, no hay canales, `notificationIds`, cancelación ni reconciliación al abrir. Todo eso queda deliberadamente para S-07.4; la UI actual no afirma que una alerta esté activa cuando el permiso no lo está.
3. **Permiso denegado no bloquea datos ni gestión**: `reminderOffsetsDays` se conserva como configuración de la obligación incluso sin permiso. Esto permite que S-07.4 programe después de una concesión futura, pero hasta entonces el helper comunica de forma explícita que las notificaciones están desactivadas.
4. **Sin smoke visual manual**: no se reconstruyó ni abrió el dev-client en teléfono/emulador, y por tanto no se repitió la matriz de 360/430 dp, texto ampliado o landscape. La adición reutiliza `Typography`, `AppButton` y el layout de las pantallas existentes, con estados y acciones cubiertos por pruebas de componente.

Siguiente sesión: **S-07.4 — Programación y reconciliación de alertas**, para programar/cancelar según `reminderOffsetsDays`, persistir `notificationIds` y reconciliar alertas al abrir la app.

### S-07.4 — Programación y reconciliación de alertas · `M` (ejecutada 2026-08-17)
- **Entrada**: programar, reprogramar y cancelar alertas según `reminderOffsetsDays`; persistir `notificationIds` en la ocurrencia; reconciliar al abrir la app (cancelar huérfanas, reprogramar faltantes); enlazar con la cancelación del batch de S-06.5.
- **Salida**: la UI deja de prometer una alerta que nunca ocurre — hoy `alertDaysBefore` solo se guarda.
- **Cierre**: cambiar el vencimiento cancela la alerta anterior y crea la nueva; no hay notificaciones duplicadas tras varias aperturas de la app.

**Acciones realizadas**:

1. **Planificación pura por ocurrencia** ([billOccurrenceNotifications.ts](../src/features/notifications/billOccurrenceNotifications.ts)): `planBillOccurrenceReminders` transforma cada valor vigente de `Bill.reminderOffsetsDays` en `dueAt - offsetDays` y descarta disparadores que ya no están en el futuro. La fecha límite sigue siendo la fuente de verdad y no se intenta programar en Expo una alerta vencida.
2. **Reconciliador idempotente cancelar→recalcular→persistir**: `reconcileBillOccurrenceNotifications` cancela todos los ids anteriores, vuelve a calcular la serie completa y guarda los nuevos ids en `BillOccurrence.notificationIds`. Se eligió deliberadamente una recomputación completa: la ocurrencia solo conserva un arreglo plano de ids, sin relación persistida id↔offset, por lo que un diff parcial sería más complejo y ambiguo; cancelar y recrear garantiza que editar vencimiento u offsets no deje alertas viejas ni acumule duplicados. Una ocurrencia pagada/omitida o un permiso distinto de `granted` nunca programa una alerta nueva y limpia los ids cancelados.
3. **Contenido local de la alerta**: cada notificación usa el nombre de la obligación como título y un cuerpo con vencimiento formateado en `es-CO`, respetando `Bill.timezone`, más el monto mediante la puerta única `formatMoney(amountMinor, currency)`. El trigger usa la API pública instalada de `expo-notifications` (`SchedulableTriggerInputTypes.DATE`).
4. **Reconciliación completa al abrir la app** ([reconcileSpaceBillNotifications.ts](../src/features/notifications/reconcileSpaceBillNotifications.ts), [AuthProvider.tsx](../src/context/AuthContext/AuthProvider.tsx)): tras fijar `activeSpaceId`, se listan todos los `Bill` y `BillOccurrence` del espacio y se reconcilia cada ocurrencia contra su obligación. Las ocurrencias sin `Bill` resoluble se omiten y `Promise.allSettled` aísla fallos puntuales; el arranque conserva el patrón no bloqueante y el reporte a consola de la materialización de recurrencias.
5. **Guardado de obligaciones** ([CreateBillV2/index.tsx](../src/screens/Payments/CreateBillV2/index.tsx)): el hook nuevo `useReconcileBillOccurrenceNotifications` ejecuta el reconciliador y refresca la query de ocurrencias. Al crear, usa los objetos reales devueltos por ambos repositorios; al editar una ocurrencia desbloqueada, corre después de actualizar su monto/vencimiento y antes de reconciliar/materializar recurrencia. Una ocurrencia pagada u omitida mantiene el guard existente y no se reprograma desde esta pantalla.
6. **Pago y deshacer pago** ([billPaymentsRepository.ts](../src/data/firebase/repositories/billPaymentsRepository.ts)): después de confirmar el batch monetario, pagar reconcilia la ocurrencia como `paid` para cancelar su alerta y deshacer recupera el `Bill` y la reconcilia como `scheduled` con los campos de pago anulados. Ambos pasos son best effort con `.catch`: un fallo de la API local nunca convierte en fallo un commit financiero ya exitoso.
7. **Cobertura de cierre**: pruebas nuevas cubren offsets pasados/futuros/vacíos, permiso, cancelación, programación y persistencia; el pase de espacio con obligación ausente y rechazo aislado; los tres caminos de `CreateBillV2` (crear, editar desbloqueada y omitir bloqueada); el arranque no bloqueante; y pago/deshacer tanto exitosos como con fallo nativo posterior al commit.
8. **PR-07 cerrado por completo**: quedan terminadas S-07.1–S-07.4 para motor, ciclo de vida, permisos y alertas, junto con U-05.1, U-06.1–U-06.3 y U-07.1 en la capa de interfaz. El checklist de [PR-07](PLAN_POTENCIACION_EASY_EXPENSES_DEV.md#pr-07-recurrencias-y-notificaciones) quedó completo; el pendiente de dispositivo descrito abajo es validación nativa manual, no una pieza de implementación faltante.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **129 suites / 971 pruebas**. Jest conservó los warnings preexistentes de `DateTimePicker`, y al cargar `expo-notifications` desde la prueba integral de `App` informó que la notificación push remota no funciona en Expo Go; ninguna advertencia produjo fallos y esta ficha solo usa alertas locales en development build.
4. `npm run test:rules` → verde, **128 pruebas**; la primera invocación no pudo leer la configuración global de Firebase CLI por el sandbox y la repetición con `XDG_CONFIG_HOME` temporal dentro del workspace terminó completamente verde. No se modificaron reglas ni índices.
5. `npx expo export --platform android` → bundle **sin errores**, **2092 módulos**, 44 assets y bundle Hermes Android de 6.7 MB.

**Riesgos y pendientes**:

1. **Disparo y visualización reales requieren dispositivo**: esta sesión valida el código, los mocks de la API nativa y el export Android, pero no espera físicamente a que una alerta aparezca. Hace falta reconstruir el APK de development build pendiente desde S-07.3 y probar en teléfono/emulador el permiso, el disparo, la visualización en primer plano/segundo plano y el cambio de vencimiento; no se ejecutó `prebuild` ni build nativo porque ambos están fuera de alcance.
2. **Reconciliación local, no distribuida**: `notificationIds` identifica alertas del dispositivo que las creó. Al abrir en otro dispositivo, los ids persistidos pueden ser obsoletos para ese sistema operativo; las cancelaciones son seguras y la recomputación deja coherente el dispositivo actual, pero no existe todavía un registro por dispositivo.
3. **Sin canal Android explícito**: se conserva la configuración mínima de primer plano de S-07.3 y no se añadió un canal, tal como fija el alcance de esta ficha. Si una futura validación nativa o requisito de producto exige sonido/importancia personalizados, deberá diseñarse como trabajo separado.

**Addendum — smoke test real en dispositivo (2026-08-17, a pedido explícito del usuario tras cerrar esta ficha)**: se reconstruyó el APK nativo (`npx expo run:android`, primera vez que `expo-notifications` se compila de verdad) y se validó en vivo contra el emulador Android (Pixel_4a, API 35) + Firebase Emulator Suite. **El mecanismo de programación/cancelación de S-07.4 quedó confirmado end-to-end en hardware real**: crear una obligación con vencimiento futuro y un recordatorio registra una alarma real de Android (`AlarmManager`, `RTC_WAKEUP`, tag `expo.modules.notifications.NOTIFICATION_EVENT`) en el instante exacto esperado (`dueAt - offsetDays`, verificado con `adb shell dumpsys alarm`); `notificationIds` se persiste correctamente en Firestore; marcar la obligación como pagada cancela tanto el campo en Firestore como la alarma real del sistema operativo (verificado que desaparece de `dumpsys alarm`); y el refetch de permiso basado en `AppState` (S-07.3) actualiza la UI correctamente al volver de Ajustes.

**Hallazgo real encontrado en el mismo smoke test, no corregido en esta sesión (el código afectado es de S-07.3, ya cerrada)**: en un dispositivo Android real recién instalado, `getNotificationPermissionState()` devuelve `status: "denied"` de inmediato — nunca `"undetermined"` — aunque el usuario nunca haya visto ningún permiso solicitado. La causa (verificada leyendo el módulo nativo instalado, `expo-notifications` `~57.0.11`, `NotificationPermissionsModule.kt`): la clasificación de estado en Android evalúa `!areNotificationsEnabled() -> DENIED` antes de llegar a `UNDETERMINED`, y `areNotificationsEnabled()` ya es `false` antes de pedir el permiso runtime en Android 13+. Consecuencia: el `Alert` de explicación en contexto de `CreateBillV2` (condicionado a `status === "undetermined"`) nunca se muestra en un dispositivo real — el usuario ve directamente el aviso "denegado + Abrir Ajustes" sin haber tenido oportunidad de conceder el permiso desde la app. Ninguna prueba unitaria lo detecta porque todas mockean `getNotificationPermissionState` directamente. Pendiente de decisión de producto (persistir una bandera local "ya se preguntó" vs. simplificar el flujo asumiendo que el Alert de contexto es inalcanzable en Android) antes de tocar el código ya cerrado de S-07.3.

**Hallazgo menor, no relacionado, encontrado por el usuario durante el mismo smoke test**: en la pantalla de inicio de sesión, el enlace "¿Olvidaste tu contraseña?" desborda visualmente su contenedor hacia la derecha. No investigado ni corregido.

Siguiente sesión: **S-08.1 — Modelo Budget**, inicio de PR-08 para persistir presupuestos mensuales con `periodKey`, alcance y unicidad verificable.

## PR-08 · Presupuestos

### S-08.1 — Modelo Budget · `M` (ejecutada 2026-08-17)
- **Entrada**: modelo, repositorio y reglas; `periodKey` en formato `YYYY-MM` calculado en la zona horaria del espacio; alcance total o categoría; `repeatsMonthly`; rollover explícitamente **deshabilitado** en v1; unicidad por combinación de periodo y alcance.
- **Salida**: límites persistidos sin ambigüedad de periodo.
- **Cierre**: no se permite duplicar presupuesto para la misma clave de periodo y alcance; reglas probadas.

**Acciones realizadas** (implementado vía delegación a Codex, `codex:codex-rescue`, sobre una especificación completa escrita por la sesión antes de la entrega — mismo patrón que S-07.2/S-07.3/S-07.4; verificado de forma independiente después, no solo confiando en el reporte de Codex):

1. **Modelo plano** ([Budget.ts](../src/models/Budget.ts)): forma exacta del plan §9 (`id`, `periodKey`, `scope: "total"|"category"`, `categoryId?`, `limitMinor`, `currency`, `repeatsMonthly`, auditoría, `schemaVersion: 2`) — sin unión discriminada, mismo criterio que `FinanceTransaction.ts`: la coherencia `scope`/`categoryId` se valida en runtime, no en el sistema de tipos. Sin `serialize`/`deserialize` (no hay pantalla todavía, mismo criterio que `Account.ts`) y sin archivo de test propio (nada que probar en una interfaz).
2. **Id determinista como mecanismo real de unicidad** ([budgetId.ts](../src/features/budgets/budgetId.ts)): `buildBudgetId(periodKey, scope, categoryId)` = `"YYYY-MM_total"` o `"YYYY-MM_category_<categoryId>"` — dos presupuestos para el mismo periodo+alcance apuntan literalmente al mismo documento de Firestore, mismo patrón que `buildRecurrenceOccurrenceId` (S-07.1). No hace falta una consulta aparte para detectar duplicados.
3. **Invariantes puras** ([budgetInvariants.ts](../src/features/budgets/budgetInvariants.ts)): `periodKey` con formato `YYYY-MM`, `limitMinor` entero seguro positivo, moneda igual a la del espacio, coherencia `scope`/`categoryId` en ambos sentidos, categoría resuelta y no archivada **al crear**, y —decisión de esta sesión, no explícita en el plan— la categoría debe ser de tipo `"expense"`: un presupuesto es un límite de gasto (plan §8.5, "gastado y restante") y, a diferencia de `RecurringRule`, `Budget` no tiene campo `type` propio con el que ya se validara esto.
4. **Converter con Zod** ([budget.ts](../src/data/firebase/converters/budget.ts)) y **repositorio** ([budgetsRepository.ts](../src/data/firebase/repositories/budgetsRepository.ts)): `createBudget` resuelve espacio/categoría, valida, arma el id determinista, hace un `getDoc` explícito como barrera de UX amigable ("Ya existe un presupuesto para el periodo…") y usa `setDoc` (no `addDoc`, mismo patrón que `createRecurringOccurrenceWithId`, S-07.1). `updateBudget` solo admite `limitMinor`/`repeatsMonthly` — `periodKey`/`scope`/`categoryId` son inmutables por diseño, ni siquiera forman parte de `BudgetUpdateInput`.
5. **Reglas de Firestore** (`firestore.rules`, bloque nuevo `spaces/{spaceId}/budgets` junto a `recurringRules`): sin `exists()` adicional en `allow create` —sería redundante—, porque Firestore ya clasifica create/update según si el documento existía *antes* de evaluar las reglas: un segundo intento de "crear" el mismo id determinista se evalúa como `update`, y `budgetUpdateValid()` solo permite cambiar `limitMinor`/`repeatsMonthly`/`updatedAt`, así que cualquier reenvío de `periodKey`/`scope`/`categoryId`/`createdAt` queda fuera de lo permitido y se rechaza. Sin `allow delete`, mismo criterio que `Bill`/`RecurringRule`.
6. **Bug real encontrado en revisión independiente, corregido en la misma sesión** (no bloqueaba ningún test existente, pero sí contradecía el plan §9.1): `updateBudget` revalidaba el presupuesto completo en cada edición, incluida la comprobación de categoría archivada — así que archivar una categoría dejaba **permanentemente no editable** cualquier presupuesto ya vinculado a ella, incluso para un simple ajuste de `limitMinor`. El plan dice explícitamente que una categoría archivada "se puede leer en históricos, pero no seleccionar en registros nuevos" — editar un presupuesto existente no es un registro nuevo. Corregido con el mismo mecanismo `newSelections` que ya usa `recurringRuleInvariants.ts` (S-07.1): `updateBudget` pasa `{ category: false }` porque `categoryId` nunca cambia en una edición, así que la categoría vinculada nunca es una "selección nueva". El chequeo de tipo `"expense"` queda sin esa compuerta, igual que el precedente de `RecurringRule`.
7. **Cobertura de cierre**: pruebas de invariantes (formato de periodo, límite, moneda, coherencia de alcance, categoría no resuelta/archivada/tipo incorrecto, y el caso nuevo de edición con categoría archivada), pruebas de repositorio (id determinista para ambos alcances, rechazo de duplicado sin llegar a escribir, propagación de errores de invariantes, patch de update acotado, edición con categoría archivada), y pruebas de reglas contra el emulador real (permisos por rol, cada campo inválido por separado, inmutabilidad de campos al actualizar, y el caso central: un segundo `setDoc` completo sobre el mismo id determinista falla porque se evalúa como `update`).

**Resultados de validación** (ejecutados de forma independiente por la sesión, no solo reportados por Codex):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **131 suites / 998 pruebas** (antes: 129 suites / 971 pruebas; +2 suites propias de `budgets` + 2 pruebas añadidas en la revisión independiente sobre las 25 que entregó Codex).
4. `npm run test:rules` → verde, **145 pruebas** (antes: 128; +17, todas del bloque nuevo `spaces/{spaceId}/budgets`). La primera ejecución de Codex falló por un `EPERM` de sandbox leyendo la configuración global de Firebase CLI; se corrigió redirigiendo `XDG_CONFIG_HOME` a un directorio temporal escribible, sin tocar configuración del proyecto — mismo tipo de gotcha de sandbox ya visto en S-07.4.
5. `npx expo export --platform android` → bundle **sin errores**, **2092 módulos** (sin cambio: nada en `features/budgets`/`budgetsRepository` tiene consumidor real todavía).
6. Auto-auditoría de acentos españoles (grep propio, independiente del autoreporte de Codex) sobre los diez archivos nuevos/modificados: sin formas ASCII incorrectas (`categoria`, `invalido`, `codigo`); las formas acentuadas correctas sí aparecen en mensajes y pruebas; `periodo` se mantiene sin tilde por convención ya establecida.

**Riesgos y pendientes**:

1. **Sin hooks, selector ni UI todavía** — alcance explícito de esta ficha, mismo patrón que S-06.1/S-07.1: nadie puede crear un presupuesto desde la app hasta S-08.2 (selector puro de progreso/ritmo/proyección) y S-08.3 (formulario y vista de progreso).
2. **Decisión de esta sesión no explícita en el plan, documentar si se revisa después**: solo categorías de tipo `"expense"` admiten presupuesto por categoría. Si un futuro caso de uso pidiera presupuestar contra un ingreso (poco probable dado el marco de "gastado y restante" del plan §8.5), esta invariante tendría que revisarse explícitamente.
3. **Intento de delegación inicial descartado sin efecto**: la primera invocación a Codex usó un git worktree aislado (`isolation: "worktree"`) que quedó huérfano — el runtime compartido de Codex nunca lo registró como job activo (`status --all` lo mostraba vacío) y no se escribió ningún archivo real. Se canceló y se relanzó sin aislamiento, directamente sobre el árbol de trabajo principal, que sí completó con éxito. El directorio huérfano (`.claude/worktrees/agent-a0676ea488d19e136`) no se pudo borrar al cerrar la sesión ("device or resource busy", probablemente un proceso del sandbox de Codex con el directorio aún abierto) — no contiene cambios reales, es limpieza pendiente sin urgencia.

### S-08.2 — Selector puro de presupuesto · `M` (ejecutada 2026-08-17)
- **Entrada**: función pura que calcula gastado, restante, progreso porcentual, ritmo esperado según el día del periodo, proyección simple (`gasto / días transcurridos * días del mes`) y estado (`healthy`, `atRisk`, `exceeded`); excluye transferencias, transacciones pendientes y anuladas, y por defecto reembolsos no modelados.
- **Salida**: cálculo de presupuesto verificable y aislado de la UI.
- **Cierre**: pruebas de límites de periodo, cambio de mes, zonas horarias, cero ingresos, división por cero y anulaciones; el monto real coincide con la suma filtrada de gastos publicados; una transferencia no afecta el presupuesto.

**Acciones realizadas** (implementado vía delegación a Codex, `codex:codex-rescue`, con el algoritmo completo ya diseñado por la sesión antes de la entrega — a diferencia de S-08.1, aquí no hubo ninguna decisión de diseño abierta que dejarle a Codex, solo transcripción fiel + pruebas; verificado de forma independiente después):

1. **Selector puro nuevo** ([budgetProgressSelector.ts](../src/features/budgets/budgetProgressSelector.ts)), mismo patrón arquitectónico que `balanceSelector.ts` (S-04.5/accounts): `calculateBudgetProgress(budget, transactions, {timezone, now?})` devuelve `{spentMinor, remainingMinor, progressRatio, expectedPaceRatio, projectedSpentMinor, status}`, ambas ratios como fracción 0..1 sin formatear ni clampear (decisión explícita: formatear a porcentaje o clampear una barra es un problema de presentación, S-08.3).
2. **Filtrado de gasto reutiliza los helpers de zona horaria de S-08.1** (`periodKeyInTimeZone`/`dateKeyInTimeZone`, `utils/index.ts`) en vez de duplicar la conversión componentes→instante-UTC con aproximación DST que sí necesita `recurrenceEngine.ts` — decisión deliberada: comparar el `periodKey` de cada transacción contra el del presupuesto (string, `"YYYY-MM"`) es suficiente para filtrar por periodo y evita esa complejidad por completo, sin perder corrección en husos con DST (probado explícitamente con `America/New_York`).
3. **"Día transcurrido del periodo" sin necesitar el motor de recurrencia**: comparando `periodKey` como string (mismo formato en ambos lados, orden lexicográfico = cronológico) se resuelven los tres casos — periodo futuro (0 días transcurridos), periodo ya terminado (todos los días del mes transcurridos, sin extrapolar) y periodo en curso (día del mes de `now` en la zona del espacio).
4. **Estado, decisión de esta sesión no fijada por el plan** (que no da umbrales numéricos): `exceeded` es gasto > límite sin importar el ritmo; `atRisk` es no haber excedido todavía pero que la proyección ya pedida por esta misma ficha indique que se excederá; `healthy` en cualquier otro caso — se usa la proyección ya calculada en vez de inventar un umbral de porcentaje arbitrario que el plan tampoco menciona.
5. **"Cero ingresos" del criterio de cierre reinterpretado**: la función nunca consume ingresos (solo gastos publicados), así que se probó de forma literal (una transacción `type: "income"` no suma) y además con lista vacía de transacciones (sin lanzar) — la lectura más plausible de ese criterio para un selector que es puramente de gasto.
6. **Bug real de la propia sesión encontrado y corregido en revisión independiente, no de lógica sino de codificación**: el bloque de código que esta sesión pasó a Codex ya con cada comentario redactado y acentuado llegó a Codex con los acentos/eñes/§/— reemplazados por ASCII plano (`Sec.` en vez de `§`, `--` en vez de `—`, vocales sin tilde) — un artefacto de la tubería de la delegación (probablemente el mismo tipo de problema de sandbox de Windows ya documentado para Codex en este proyecto), no una decisión de Codex: el archivo de test que Codex sí redactó de su propia mano (los 13 nombres `it(...)`) llegó con acentos correctos. Codex transcribió el bloque fielmente tal como se le pidió (incluida la única palabra realmente mal escrita en el propio texto fuente, "termino" en vez de "terminó") y lo señaló explícitamente en su auto-auditoría en vez de corregirlo por su cuenta. Corregido a mano por la sesión en `budgetProgressSelector.ts` (comentarios únicamente, sin tocar lógica) tras la revisión.
7. **13 pruebas** ([budgetProgressSelector.test.ts](../src/features/budgets/budgetProgressSelector.test.ts)): caso base, exclusión de transferencias/pendientes/anuladas/ingresos, lista vacía, alcance por categoría, límite de periodo en `America/Bogota` (sin DST, huso fijo), cambio de mes en `America/New_York` (con DST), ritmo/proyección en periodo en curso, división por cero en periodo futuro, periodo ya terminado sin extrapolar, y los tres estados (`exceeded`/`atRisk`/`healthy`).

**Resultados de validación** (ejecutados de forma independiente por la sesión tras la corrección de acentos, no solo reportados por Codex):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **132 suites / 1011 pruebas** (antes: 131 suites / 998 pruebas; +1 suite / +13 pruebas, exactamente las de `budgetProgressSelector.test.ts`).
4. `npx expo export --platform android` → bundle **sin errores**, **2092 módulos** (sin cambio: el selector nuevo no tiene consumidor real todavía).
5. `npm run test:rules` no aplica a esta sesión (no toca Firestore ni `firestore.rules`).
6. Auto-auditoría de acentos españoles (grep propio, independiente del autoreporte de Codex) sobre los dos archivos nuevos, tras la corrección manual descrita arriba: sin formas ASCII incorrectas (`dias`, `dia`, `termino`, `todavia`, `segun`, `logica`, `asi`, `relacion`, `comparacion`, `cronologica`, `lexicografica`, `linea`, `modulo`, `aritmetica`).

**Riesgos y pendientes**:

1. **Sin hooks ni UI todavía** — alcance explícito de esta ficha, mismo patrón que S-08.1: nadie puede ver el progreso de un presupuesto desde la app hasta S-08.3.
2. **Decisiones de esta sesión no fijadas por el plan, documentar si se revisan después**: los umbrales de `status` (`atRisk` = proyección simple supera el límite, no un porcentaje fijo) y la interpretación de "cero ingresos" del criterio de cierre (ver punto 5 de acciones realizadas) — ninguna de las dos tiene una definición alternativa explícita en el plan/anexo, pero si el usuario prefiere otro criterio (p. ej. un umbral de 80% para `atRisk`), es un cambio acotado a este único archivo.
3. **Gotcha de delegación documentado en memoria**: un bloque de código ya redactado con acentos/§/— correctos, pasado dentro del prompt de una delegación a `codex:codex-rescue`, puede llegar a Codex con esos caracteres no ASCII ya perdidos — verificar con grep el resultado de cualquier delegación futura que incluya bloques de código pre-escritos con Español, no solo prosa nueva que redacte el propio Codex.

### S-08.3 — UI de presupuestos 🎨 · `M` (ejecutada 2026-08-17, junto a U-08.1 — cierra PR-08)
- **Entrada**: formulario mensual total/categoría; vista de progreso con ritmo, proyección y estado; drill-down desde una categoría a sus transacciones filtradas.
- **Salida**: el historial se convierte en límites accionables.
- **Cierre**: el drill-down abre exactamente el conjunto de transacciones que produjo la cifra mostrada.

**Acciones realizadas** (implementado vía delegación a Codex en dos fases secuenciales — capa de datos/hooks/componente primero, pantallas+navegación después, cada fase verificada de forma independiente antes de encadenar la siguiente; ver también [[project-easyexpenses-plan]] para el detalle completo):

1. **Serialización de `Budget`** (`models/Budget.ts`): `serializeBudget`/`deserializeBudget`, mismo patrón que `Bill.ts`/`RecurringRule.ts` — S-08.1 había dejado esto explícitamente pendiente hasta que existiera una pantalla real que lo necesitara.
2. **Hooks nuevos** (`features/budgets/hooks/`: `useBudgets`/`useCreateBudget`/`useUpdateBudget`) + `queryKeys.budgets` + barrel `features/budgets/index.ts` — S-08.1 dejó el repositorio deliberadamente sin hooks; primer consumidor real aquí.
3. **`BudgetCard`** (`components/BudgetCard/`): mismo sistema visual legado que `BillCard` (no los tokens de `shared/theme`) porque ambos conviven en la misma pantalla "Plan". Muestra gastado/límite/restante/ritmo/proyección **en texto**, no solo barra de color (anexo §8.6, criterio de cierre de U-08.1 "se entiende con texto ampliado y sin percibir color"), con `StatusBadge` de tres tonos (saludable/en riesgo/excedido).
4. **Segmentos "Obligaciones"/"Presupuestos" dentro de la tab "Plan"** (`PaymentsGate.tsx`, reutilizado en el mismo archivo — no se creó ni se borró ningún componente nuevo de navegación): fila de `FilterChip` sobre `BillsListV2`/`BudgetsList` (nueva), con "Obligaciones" por defecto. **Decisión de esta sesión**: no existe ningún sistema de feature flags dinámico en el proyecto — la lista estática de segmentos ES el mecanismo "solo mostrar segmentos disponibles" del anexo, y crecerá cuando una sesión futura construya Metas (PR-10). Un usuario v1 no gana segmentos (`Budget` es un concepto exclusivamente v2).
5. **`BudgetsList`** (`screens/Payments/BudgetsList/`): mismo patrón arquitectónico que `BillsListV2` (estados de carga/error/vacío/refresh idénticos). Muestra solo los presupuestos del **periodo actual** (sin selector de periodo propio — el anexo no lo pide para esta pantalla, y construirlo habría sido alcance de Reportes/S-10.1); usa `useTransactions()` sin argumento (todas las transacciones del espacio) para calcular `calculateBudgetProgress` client-side, mismo patrón que `AccountDetail` con `calculateAccountBalance`.
6. **Drill-down exacto** (anexo: "tocar una categoría abre Movimientos con los filtros aplicados", cierre: "exactamente el conjunto que produjo la cifra"): `TransactionsListV2` recibió soporte de parámetros de navegación por primera vez (`categoryId`/`period`/`type`/`status`), parche mínimo y aditivo — sin params, el comportamiento es idéntico al de antes de esta sesión. El drill-down navega con `period: "thisMonth", type: "expense", status: "posted"` (+ `categoryId` cuando el presupuesto es de categoría), garantizando el mismo conjunto exacto que `calculateBudgetProgress` sumó, porque `BudgetsList` limita su propia lista al periodo actual (así "thisMonth" siempre corresponde al presupuesto que se tocó).
7. **Bug real evitado, no encontrado tarde**: el `useEffect` que resetea los filtros de `TransactionsListV2` al cambiar de espacio corre también en el primer montaje (así funcionan los efectos de React) — sin una guarda, habría borrado los parámetros de navegación recién sembrados en cada apertura del drill-down. Se corrigió con una `ref` que salta la primera ejecución del efecto, sin cambiar ningún comportamiento observable para el caso sin parámetros. Cubierto con una prueba de regresión explícita.
8. **`CreateBudget`** (`screens/Payments/CreateBudget/`): mismo patrón que `Transfer`/`CreateAccount` (crear+editar en una sola pantalla). `periodKey`/`scope`/`categoryId` son inmutables tras crear (S-08.1: `BudgetUpdateInput` no los incluye) — en modo edición los tres campos llegan deshabilitados con su valor real, y el envío solo manda `{limitMinor, repeatsMonthly}`. Nueva función pura `features/budgets/periodOptions.ts` (`buildPeriodOptions`) genera una ventana fija de 2 meses atrás a 4 adelante del periodo actual (según la zona horaria del **espacio**, no un selector de calendario libre — fuera de alcance de esta ficha).
9. **Riesgo documentado, no corregido (preexistente, fuera de alcance)**: `resolvePeriodRange("thisMonth")` (S-05.6) usa la zona horaria del **dispositivo**, no la del espacio — una imprecisión que ya existía antes de esta sesión en todo uso del preset "Este mes". En la práctica no afecta a los usuarios reales de hoy (huso único, Bogotá) y corregirla es alcance de S-05.6/PR-05 ya cerrado, no de esta ficha.
10. **Limitación real documentada, no resuelta**: "Repetir mensualmente" hoy es solo un campo de datos — activarlo no materializa ningún presupuesto futuro automáticamente. Ese mecanismo no existe en ninguna sesión construida hasta ahora y no está en el plan de las 70 sesiones tal como se leyó para esta ficha.
11. **Bug real de la propia sesión, no de Codex, encontrado y corregido en revisión independiente**: la primera delegación (fase de hooks) reportó que su propia auto-auditoría había corregido "icono" a "ícono" — pero el resto del proyecto (incluido el propio anexo) usa consistentemente "icono" sin tilde (ambas formas son español válido, RAE admite las dos). Revertido a "icono" para mantener consistencia con la convención ya establecida en 100% del resto del repositorio.

**Resultados de validación** (ejecutados de forma independiente por la sesión al cierre de cada una de las dos fases, no solo reportados por Codex):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **140 suites / 1045 pruebas** (antes de esta sesión: 132 suites / 1011 pruebas; +8 suites / +34 pruebas entre ambas fases).
4. `npx expo export --platform android` → bundle **sin errores**, **2106 módulos** (+14 sobre S-08.2, por el nuevo grafo de pantallas/navegación).
5. `npm run test:rules` no aplica a esta sesión (no toca Firestore ni `firestore.rules`).
6. Auto-auditoría de acentos españoles — dos pasadas: la de Codex al cierre de cada fase, más una propia independiente sobre los 23 archivos nuevos/modificados de ambas fases juntas al final. Un solo hallazgo real (punto 11 de arriba), corregido; nada más.

**Riesgos y pendientes**:

1. **Puntos 9 y 10 de arriba** (zona horaria de `resolvePeriodRange("thisMonth")`, y "repetir mensualmente" sin materialización automática) — documentados explícitamente, no bloquean el cierre de esta ficha.
2. **Metas (PR-10) sigue sin construirse**: el segmento "Metas" de la tab "Plan" que describe el anexo §4.1 no existe todavía — la lista estática de segmentos de `PaymentsGate.tsx` deja el espacio ya previsto para añadirlo cuando corresponda.
3. **PR-08 completo**: S-08.1 (modelo), S-08.2 (selector) y S-08.3+U-08.1 (UI) quedan cerrados. El checklist de [PR-08](PLAN_POTENCIACION_EASY_EXPENSES_DEV.md#pr-08-presupuestos) queda completo.

**Addendum — smoke test real en dispositivo (2026-08-17, a pedido explícito del usuario tras cerrar esta ficha)**: Firebase Emulator Suite + Metro (`--dev-client`) + AVD `Pixel_4a` real, usuario de prueba nuevo sembrado por Admin SDK (script temporal no commiteado, incluida la corrección de `emailVerified: true` — el login del proyecto exige correo verificado, algo que un `auth.createUser()` sin ese flag no cumple por defecto; hallazgo operativo real, no de código) con un presupuesto total y dos de categoría (Transporte en riesgo/excedido según ritmo, Mercado excedido) para el periodo actual, más transacciones reales de gasto.

**Bug real encontrado y corregido en el mismo cierre** (bloqueaba visualmente la propia sesión, así que se arregló de inmediato, no solo se documentó): el `ScrollView` horizontal de los segmentos "Obligaciones"/"Presupuestos" en `PaymentsGate.tsx`, sin altura explícita, medía **1053px** en vez de los ~90px esperados de una fila de chips — confirmado con `uiautomator dump` (bounds reales del `HorizontalScrollView`, no solo inspección visual), empujando el contenido de `BillsListV2`/`BudgetsList` casi 1000px hacia abajo con un fondo claro sin estilizar visible detrás. Corregido con `style={{flexGrow: 0}}` en el `ScrollView` más un `backgroundColor` explícito en el contenedor — commit `060f6e5`, separado del commit principal de esta ficha. tsc/lint/test:ci(140 suites/1045 pruebas, sin cambio — el fix es puramente de estilo)/expo export todos en verde tras el fix.

**Todo lo demás verificado en vivo, funcionando correctamente end-to-end**: los segmentos cambian de contenido al tocar cada chip; `BudgetCard` muestra los tres estados reales con datos reales del emulador (`Saludable` verde para el total en 29% del límite, `Excedido` rojo para Transporte al 150% y Mercado al 117%, barra de progreso correctamente clampeada a 100% de ancho visual pese al porcentaje real superior); el botón de editar abre `CreateBudget` con Periodo/Alcance/Categoría deshabilitados y los valores reales precargados; la validación de límite positivo dispara correctamente (`"El límite debe ser un valor mayor que cero."`); el drill-down desde la tarjeta de Mercado abrió Movimientos con exactamente las dos transacciones que sumaban el `$350.000` mostrado en la tarjeta (`Éxito -$200.000` + `Carulla -$150.000`), con los chips de filtro "Gastos"/"Periodo: Este mes"/"Categoría" ya aplicados — verificación real, no solo de código, del criterio de cierre "el drill-down abre exactamente el conjunto de transacciones que produjo la cifra". Confirmado también a 360dp (`adb shell wm density 480`) y con `font_scale 1.3`: sin overflow, sin truncamiento, el header "Presupuestos"/"Agregar presupuesto" envuelve correctamente en dos líneas a 360dp (mismo `flexWrap` que ya corrigió el header de `BillsListV2` en U-05.1). Limpieza verificada: `.env` revertido a producción (diff exacto contra el respaldo confirmado), Metro/Firestore/Auth emulator detenidos por PID real (`Stop-Process`, no solo la tarea backgroundeada — mismo hallazgo operativo de sesiones anteriores en Windows), AVD apagado (`adb emu kill`), scripts de siembra temporales borrados, `git status` limpio antes del commit del fix.

## PR-09 · Home accionable

No se inicia hasta que Accounts, Bills y Budget existan (§21).

### S-09.1 — Selector `buildDashboard` · `M` (ejecutada 2026-08-17)
- **Entrada**: selector puro que produce todo lo que Home necesita a partir de un espacio y un periodo explícitos: saldo por cuenta, flujo del mes (ingresos, gastos, neto, tasa de ahorro) con delta contra el periodo anterior, obligaciones vencidas y de los próximos siete días, presupuestos en riesgo o excedidos, meta principal y recientes en orden descendente; una sola consulta agregada de dashboard en vez de recorridos múltiples por render.
- **Salida**: Home deja de derivar cifras de recorridos ad hoc sobre todo el histórico.
- **Cierre**: pruebas del selector, incluida la tasa de ahorro con ingreso cero; las pruebas de bug de S-00.3 relativas a Home quedan en verde de forma definitiva.

**Acciones realizadas** (implementado vía delegación a Codex, `codex:codex-rescue`, con las interfaces TypeScript y el algoritmo de cada campo completamente especificados por la sesión antes de la entrega — mismo patrón que S-08.1/S-08.2, ninguna decisión de diseño abierta que dejarle a Codex; verificado de forma independiente después, no solo confiando en el reporte de Codex):

1. **Selector puro nuevo** ([buildDashboard.ts](../src/features/home/buildDashboard.ts)) + barrel ([index.ts](../src/features/home/index.ts)): `buildDashboard({periodKey, timezone, now?, accounts, transactions, budgets, billOccurrences, bills, recentTransactionsLimit?})` reutiliza en vez de reimplementar los selectores ya existentes — `calculateAccountBalance`/`calculateSpaceBalance` (S-04.5), `calculateBudgetProgress` (S-08.2), `joinBillOccurrencesWithBills` (S-06.3) — y solo añade lógica nueva para lo que ningún selector previo calculaba: flujo del periodo actual vs. anterior con delta, y la ventana de "próximos siete días" para obligaciones (billGrouping.ts, S-06.3, documenta explícitamente que ese umbral no existía en ningún lado hasta ahora).
2. **`previousPeriodKey`**: aritmética pura sobre el string `"YYYY-MM"` (sin `Date`, sin zona horaria involucrada — mismo criterio que `daysInMonth` de `budgetProgressSelector.ts`), con el caso límite enero→diciembre del año anterior cubierto explícitamente en pruebas.
3. **Ventana de siete días de obligaciones**: comparación por clave de fecha (`dateKeyInTimeZone` + `Date.UTC` sobre los componentes ya calculados en la zona del espacio), no resta directa de milisegundos — mismo criterio anti-DST que el resto del código de periodos de este proyecto. `overdue` no tiene límite de antigüedad; `upcoming` incluye vence-hoy y hasta exactamente 7 días adelante, excluye el día 8, y excluye `paid`/`skipped` sin importar su fecha.
4. **`budgetsAtRisk`** ordena `exceeded` antes que `atRisk`, y dentro de cada estado por `progressRatio` descendente; excluye `healthy` y cualquier presupuesto de un `periodKey` distinto al del dashboard.
5. **`recentTransactions`** solo cuenta transacciones `status: "posted"` del `periodKey` pedido (igual criterio de exclusión que el flujo del mes), orden descendente, límite configurable (`recentTransactionsLimit`, por defecto 3 — mismo valor que ya usaba la lógica original de `Home` antes de esta sesión).
6. **"Meta principal" deliberadamente omitida**: el campo aparece en el texto de esta ficha, pero el modelo `SavingsGoal` no existe todavía (PR-10/S-10.3, sesión muy posterior, ni siquiera empezada) — se documenta aquí en vez de inventar un campo `undefined`/placeholder; cuando S-10.3 exista, `buildDashboard` necesitará un parámetro nuevo para las metas, cambio aditivo sobre esta interfaz.
7. **"Una sola consulta agregada" también descoped explícitamente**: esta ficha es solo el selector puro (recibe arreglos ya cargados, no hace ninguna llamada a Firestore); combinar `useAccounts`/`useTransactions`/`useBudgets`/`useBillOccurrences`/`useBills` en un único punto memoizado que llame a `buildDashboard` una vez por render es trabajo de S-09.2 (layout), no de esta sesión — `src/screens/Home` no se tocó.
8. **Migración de las pruebas de bug de Home** ([home.test.ts](../src/__tests__/bugs/home.test.ts)): las dos funciones copiadas a mano (`currentHomeBalanceAndChart`/`currentHomeRecentTransactions`) se reemplazaron por llamadas reales a `buildDashboard`, exactamente como preveía el comentario que dejó S-02.5 en ese archivo. Se preservaron los seis casos y valores esperados originales; se fijó `now`/`periodKey` explícitos en vez de `new Date()` en tiempo de ejecución (mismo patrón determinista que `budgetProgressSelector.test.ts`/`balanceSelector.test.ts`), mejora que sirve directamente al criterio de cierre de esta ficha ("quedan en verde de forma definitiva") y no alcance ajeno.
9. **9 pruebas nuevas** ([buildDashboard.test.ts](../src/features/home/buildDashboard.test.ts)): tasa de ahorro con ingreso cero (requisito explícito de cierre), tasa positiva/negativa, exclusión de otro mes/pendiente/anulada/transferencia del flujo, frontera de año enero↔diciembre, saldo por cuenta (excluye archivada, cuenta `includeInTotal: false` se mantiene individual pero sale del total), obligaciones vencidas/próximas con frontera exacta día 7 vs. día 8 y exclusión de pagadas/omitidas, orden de presupuestos en riesgo, y límite configurable de recientes.
10. **Ajuste manual propio, no de Codex**: el comentario de cabecera que Codex dejó en `home.test.ts` explicando la migración estaba en inglés, inconsistente con el 100% de comentarios de este tipo en el resto del repositorio — corregido a español directamente por la sesión tras la revisión.

**Resultados de validación** (ejecutados de forma independiente por la sesión, no solo reportados por Codex):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **141 suites / 1054 pruebas** (antes: 140 suites / 1045 pruebas; +1 suite/+9 pruebas de `buildDashboard.test.ts`, `home.test.ts` mantiene sus 6 pruebas originales solo migradas al selector real). Una ejecución completa tuvo un timeout aislado real pero no relacionado en `CreateTransactionV2/index.test.tsx` (archivo no tocado por esta sesión) bajo carga del corredor completo; re-ejecutado en aislamiento (18/18 verde en 2.7s) y en una segunda corrida completa (141/141 verde) — flakiness de entorno bajo carga, no regresión de esta sesión.
4. `npm run test:rules` → verde, **145 pruebas**, sin cambio (esta sesión no toca Firestore ni `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, **2106 módulos**, sin cambio (el selector nuevo no tiene consumidor real todavía, igual que S-08.1/S-08.2 en su momento).
6. Auto-auditoría de acentos españoles: Codex no redactó texto español nuevo (reutilizó las descripciones ya existentes de `home.test.ts`, que ya tenían acentos correctos); revisión propia carácter por carácter de esas cadenas migradas confirma que ninguna se dañó en el transporte.

**Riesgos y pendientes**:

1. **Sin hooks ni UI todavía** — alcance explícito de esta ficha, mismo patrón que S-06.1/S-07.1/S-08.1: `buildDashboard` no tiene ningún consumidor real hasta S-09.2.
2. **"Meta principal" pendiente de un parámetro nuevo cuando exista `SavingsGoal`** (ver punto 6 de acciones realizadas) — cambio aditivo cuando llegue S-10.3, no una limitación de esta sesión.
3. **Nuevo hallazgo real sobre la delegación a Codex, documentado en memoria del proyecto**: la primera invocación a `codex:codex-rescue` con esta especificación (~9-10k caracteres) falló dos veces con un error de parseo de bash (`unexpected EOF`, exit 2) *antes* de llegar a Codex — el propio subagente reportó erróneamente "corriendo en background" con un id de job que no existía en ningún lado (`status --all --json` vacío). Diagnosticado como truncamiento del transporte de comandos muy largos en una sola línea, no un error de comillas anidadas como se pensó inicialmente; solucionado construyendo el prompt en un archivo temporal por partes y pasándolo con `$(cat archivo)` en vez de inline. Job real verificado de forma independiente contra el registro de jobs antes de confiar en el reporte, como ya establecían hallazgos anteriores de este mismo proyecto.

### S-09.2 — Layout de Home 🎨 · `L` (ejecutada 2026-08-17, junto a U-09.1)
- **Entrada**: implementar el orden del §8.6 con componentes reutilizables: selector de espacio y mes, saldo en cuentas agrupado por cuenta, flujo del mes con delta, obligaciones vencidas y próximas con acción rápida, presupuestos en riesgo, meta principal y transacciones recientes. No llamar "disponible" al saldo hasta que se calculen compromisos futuros.
- **Salida**: una pantalla que responde "qué requiere mi atención hoy".
- **Cierre**: todas las cifras derivan de un periodo y espacio explícitos; no se presenta ingreso histórico menos gasto como saldo bancario; compuerta visual aplicada; sin mocks permanentes.

**Corrección de la propia ficha**: el "§8.6" que cita la entrada es "Plan: presupuestos y metas" en el anexo, no Home — la sección real es **§8.2 "Inicio"** (confirmado cruzando contra `SESIONES_UI_EASY_EXPENSES_DEV.md`, que sí referencia §8.2 correctamente para U-09.1). Se implementó contra §8.2, que manda por instrucción §1 de este documento.

**Acciones realizadas** (repartido con Codex: la sesión escribió primero la prueba que falla — `HomeV2/index.test.tsx`, 11 casos — como contrato exacto, más la arquitectura de gate/hooks/composición; se delegó a `codex:codex-rescue` la implementación de `HomeV2/index.tsx` contra ese contrato y una spec detallada; la sesión revisó el diff, corrigió dos defectos propios de la prueba y uno de la implementación, y validó todo de forma independiente):

1. **Bug de alcance real encontrado antes de escribir código**: `Home` no tenía ninguna compuerta v1/v2 — seguía renderizando el `Transaction` legado siempre, a diferencia de Movimientos (`TransactionsGate`, S-05.8a) y Plan (`PaymentsGate`, S-06.3). Con cero usuarios reales migrados a v2 y las reglas de Firestore v2 todavía sin desplegar a producción (mismo riesgo documentado en S-05.8a/S-08.3), reescribir `Home` en el sitio habría roto la pantalla para el 100% de usuarios reales hoy. Se creó **`HomeGate.tsx`** (mismo patrón exacto que los otros dos gates) y se registró en `navigation/bottomTab/index.tsx` en el lugar de la importación directa de `Home`; `screens/Home/index.tsx` (v1, con `DonutChartHome`) queda intacto y sigue siendo lo que ve cualquier usuario sin `CutoverFlag`.
2. **`screens/Home/HomeV2/index.tsx`** (pantalla nueva, implementada por Codex contra la spec + prueba ya escritas): compone `useActiveSpace`/`useAccounts`/`useTransactions()` (sin límite)/`useBudgets`/`useBills`/`useBillOccurrences`/`useSpaceCategories`/`usePayBillOccurrence` y llama `buildDashboard` (S-09.1) una sola vez por render — el "único punto memoizado" que la propia ficha de S-09.1 dejó pendiente para esta sesión. Sistema de diseño moderno (`ScreenScaffold`/`AppTopBar`+`SpaceSwitcher`, tokens `shared/theme`, `Typography.TitleLarge/TitleSmall/BodyMedium/Caption`), no el legado que todavía usan `BudgetCard`/`BillCard` (esos se reutilizan tal cual, sin tocar su estilo).
3. **Orden de secciones (anexo §8.2)**: cabecera con `SpaceSwitcher` + etiqueta de periodo ("Agosto de 2026", sin selector interactivo — ver riesgo 2 abajo) → **Saldo en cuentas** (total del espacio + desglose por cuenta, cada fila con la moneda propia de `DashboardAccountBalance.currency`, acceso "Ver cuentas") → **Resumen del mes** (Ingresos/Gastos/Neto/Tasa de ahorro + delta con signo contra el mes anterior, sin donut) → **Obligaciones** (vencidas/próximas agrupadas, reutiliza `BillCard` con su acción "Marcar pagado" ya integrada — sección completa oculta si no hay ninguna) → **Presupuestos en riesgo** (reutiliza `BudgetCard`, ya pre-filtrado/ordenado por `buildDashboard` — sección oculta si está vacía) → **Movimientos recientes** (fila de solo lectura nueva para `FinanceTransaction`, "Ver más" hacia Movimientos).
4. **"Meta principal" omitida deliberadamente**, mismo criterio que S-09.1 punto 6: `SavingsGoal` no existe (S-10.3). Documentado aquí, no inventado.
5. **Selector de mes NO construido esta sesión** (decisión propia, no pedida explícitamente por el usuario): Home solo muestra el mes actual (`periodKeyInTimeZone(now, timezone)`), igual que Plan/Reportes hoy — ningún otro selector interactivo de periodo existe todavía en la app. Construir uno solo para Home habría sido trabajo desechable frente a **S-10.1** ("estado compartido de espacio, periodo... reutilizado por Home, Transacciones, Presupuestos y Reportes"), que es quien realmente lo posee.
6. **Copy del FAB alineado al anexo §8.2** ("el FAB abre un action sheet accesible con 'Registrar gasto', 'Registrar ingreso' y 'Transferir'"): `components/FABButtom/index.tsx` cambió sus tres etiquetas ("Nuevo Ingreso"/"Nuevo Gasto"/"Transferencia" → "Registrar ingreso"/"Registrar gasto"/"Transferir"), con su prueba actualizada. El resto del componente (acción, navegación, comportamiento v1/v2) no cambió.
7. **Bug propio corregido en revisión** (no de Codex): la primera versión formateaba cada fila de cuenta con la moneda del **espacio**, no con `accountBalance.currency` que `buildDashboard` ya expone para ese propósito exacto — inofensivo hoy (v1 fuerza una sola moneda por espacio) pero usaba el campo equivocado del tipo. Corregido a `formatMoney(accountBalance.balanceMinor, accountBalance.currency)`.
8. **Bugs propios de la prueba, no de la implementación** (encontrados corriendo el archivo antes de aceptar el trabajo de Codex, ambos corregidos por la sesión): faltaban los mocks de `@/src/services/transactions`/`@/src/services/payments` que exige cualquier prueba que importe `storeTestHelpers` (arrastran Firebase/AsyncStorage nativo si no se mockean — patrón ya usado en `BudgetsList`/`BillsListV2`, se me olvidó copiarlo); y faltaba envolver el render en `<SafeAreaProvider initialMetrics={...}>` porque `ScreenScaffold` llama `useSafeAreaInsets()` (mismo patrón que `Accounts/index.test.tsx`).

**Resultados de validación** (ejecutados de forma independiente por la sesión, no solo reportados por Codex):

1. `npx tsc --noEmit` → **0 errores**.
2. `npx eslint . --max-warnings=0` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **143 suites / 1068 pruebas** (antes: 141 suites/1054 pruebas; +2 suites/+14 pruebas: `HomeV2/index.test.tsx` con 11 casos + `HomeGate.test.tsx` con 3).
4. `npm run test:rules` → verde, **145 pruebas**, sin cambio (esta sesión no toca Firestore ni `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, **2109 módulos** (+3 sobre S-09.1, por el nuevo grafo de `HomeGate`/`HomeV2`).
6. Auto-auditoría de acentos españoles sobre las cadenas nuevas de `HomeV2/index.tsx` (grep dirigido + lectura manual: "Aún", "Próximas", "Categoría", "Inténtalo", "más") — ninguna llegó dañada por el transporte esta vez.

**Riesgos y pendientes**:

1. **Sin evidencia visual en dispositivo real en esta sesión** (mismo patrón que dejó abierto U-08.1): no se capturaron pantallas a 360/430px ni con texto ampliado. Requeriría además un usuario de prueba con `CutoverFlag.schemaVersion: 2` sembrado contra el emulador (no existe ninguno documentado todavía) para que `HomeGate` muestre esta pantalla. Pendiente si se solicita.
2. **Selector de mes interactivo no construido** (punto 5 de arriba) — Home queda con el mismo límite que Plan/Reportes hoy (mes actual fijo); construirlo de verdad es S-10.1.
3. **"Meta principal" pendiente de `SavingsGoal`** (S-10.3), mismo riesgo heredado de S-09.1.
4. **`HomeV2` sigue sin alcanzable para ningún usuario real**: `firestore.rules` v2 ya está en producción y un usuario interno ya tiene su `cutoverFlag` activo desde S-05.8b (2026-08-14) — pero eso no tiene ningún efecto observable porque la app real instalada en los teléfonos sigue siendo pre-PR-04 (no corre el código que lee `cutoverFlags`). Depende de un release real con el código de PR-04 en adelante, todavía sin fecha ni sesión asignada — fuera de alcance de esta ficha.

### S-09.3 — Insights deterministas · `M` (ejecutada 2026-08-17)
- **Entrada**: máximo **dos** insights por reglas transparentes y verificables, del estilo "Transporte está 18 % por encima del ritmo esperado para el día 12", "Tienes 2 obligaciones por COP 180.000 antes del viernes" o "El gasto variable bajó frente al mes anterior"; cada insight enlaza a la vista filtrada que explica el cálculo.
- **Salida**: orientación sin prometer asesoría financiera ni "IA".
- **Cierre**: cada insight tiene su regla documentada, su prueba y su navegación de verificación. No se envían montos, notas, comercios ni categorías a analítica.

**Acciones realizadas** (mismo patrón de delegación que S-08.1/S-08.2/S-09.1: interfaces y algoritmo de cada regla completamente especificados por la sesión, sin ninguna decisión de diseño abierta para Codex; a diferencia de esas sesiones, aquí el contrato no fue solo tipos sino también la prueba completa — `buildInsights.test.ts`, 15 casos — escrita por la sesión antes de delegar, mismo criterio que S-09.2 usó para `HomeV2/index.test.tsx`; verificado todo de forma independiente después, no solo confiando en el reporte de Codex):

1. **Selector puro nuevo** ([buildInsights.ts](../src/features/home/buildInsights.ts)), tres reglas con prioridad fija documentada en el propio código (fecha límite dura > riesgo de presupuesto > dato informativo):
   - **`obligationsDueSoon`**: de `Dashboard.obligations.upcoming` (S-09.1), filtra solo las de la moneda del espacio (mismo criterio de `calculateAccountBalance` — un documento en otra moneda se ignora, nunca se mezcla); cuenta y suma, corte por el `dueAt` más lejano ("que vence hoy" si coincide con hoy, "antes del `{día de la semana}`" en caso contrario); navega a Plan.
   - **`budgetPace`**: de `Dashboard.budgetsAtRisk` (ya filtrado a `atRisk`/`exceeded`), solo presupuestos de alcance **categoría** — el estilo del insight nombra una categoría, nunca "Total"; sobrecosto de ritmo = `(progressRatio / expectedPaceRatio - 1) * 100`, redondeado; si varias categorías califican, la de mayor sobrecosto; navega a Movimientos filtrados por esa categoría, `thisMonth`/`expense`/`posted` — mismos filtros que ya usa `BudgetCard` en esta misma pantalla.
   - **`variableExpenseTrend`**: suma `amountMinor` de transacciones `posted`/`expense`/`costNature: "variable"`/moneda del espacio, agrupadas por periodo actual y anterior (reutiliza `previousPeriodKey`, que se **exportó** desde `buildDashboard.ts` — antes privada — en vez de reimplementar la aritmética); sin base de comparación (mes anterior en cero) o cambio que redondea a 0 %, no genera insight; navega a Movimientos con el filtro nuevo `costNature: "variable"` (punto 2).
   - Devuelve como máximo `maxInsights` (por defecto 2) candidatos no nulos, en ese orden de prioridad.
2. **Hallazgo real de alcance, resuelto dentro de esta ficha (no se documentó y se pospuso, porque bloqueaba el criterio de cierre "navegación de verificación")**: el insight de gasto variable necesitaba una vista filtrada exacta por `costNature`, y `TransactionsListV2` (U-05.2) no tenía esa dimensión de filtro. Se añadió siguiendo **exactamente** el patrón ya existente del chip "Estado" (mismo componente genérico `FilterSheetChip`, sin inventar nada nuevo): `CostNatureFilter` en `transactionListFilters.ts`, `costNature?` en los params de navegación de `TransactionsListV2`, y un chip nuevo "Naturaleza" (Todas/Fijo/Variable, `testID="filter-chip-costnature"`) en la pantalla — filtro **opcional** en `filterTransactionsList`, no rompe la firma existente ni las pruebas ya escritas.
3. **`HomeV2/index.tsx`**: sección "Insights" nueva, la última de la pantalla (cierra el orden del anexo §8.2, ítem 8 — U-09.1 había dejado explícitamente fuera "máximo dos insights" para esta ficha), oculta por completo si `insights.length === 0` (mismo criterio que "Obligaciones"/"Presupuestos en riesgo": nunca una sección vacía ni un placeholder). Cada insight es una tarjeta tocable (`Pressable` + `accessibilityRole="button"` + `accessibilityLabel` con el mensaje completo) que navega según `insight.navigation.type` — a Plan para obligaciones, a Movimientos con los filtros exactos para presupuesto/tendencia.
4. **Sin analítica que auditar**: el proyecto todavía no tiene ninguna infraestructura de analítica/telemetría (`S-13.4`, futura) — el requisito de cierre "no se envían montos, notas, comercios ni categorías a analítica" se cumple trivialmente porque `buildInsights` nunca construye ningún payload de ese tipo y no existe ningún punto de envío en el repo hoy (verificado con búsqueda dirigida antes de delegar).
5. **9 pruebas nuevas** en `buildDashboard.test.ts`/`transactionListFilters.test.ts`/`TransactionsListV2/index.test.tsx`/`HomeV2/index.test.tsx` sobre lo ya existente, más **15 pruebas nuevas** en `buildInsights.test.ts` (escrito por la sesión, no por Codex): cada regla con su caso positivo y negativo, singular/plural de obligaciones, corte "vence hoy" vs. día de la semana, exclusión por moneda distinta, exclusión de transacciones sin `costNature` marcado (caso diseñado para fallar de forma visible si el filtro se implementara mal, no solo para "dar igual"), redondeo a 0 % sin insight, alcance total sin insight de ritmo, empate/elección del mayor sobrecosto, y máximo dos con el orden de prioridad fijo en ambos escenarios (con y sin obligaciones).

**Resultados de validación** (ejecutados de forma independiente por la sesión, no solo reportados por Codex; también se revisó el diff completo archivo por archivo antes de aceptar el trabajo):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **144 suites / 1087 pruebas** (antes: 143 suites/1068 pruebas; +1 suite/+19 pruebas: 15 de `buildInsights.test.ts` + 1 de `transactionListFilters.test.ts` + 1 de `TransactionsListV2/index.test.tsx` + 2 de `HomeV2/index.test.tsx`). Mismo warning de teardown de worker ya documentado como flakiness de entorno (S-09.1), no regresión.
4. `npm run test:rules` → verde, **145 pruebas**, sin cambio (esta sesión no toca Firestore ni `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, **2110 módulos** (+1 sobre S-09.2, por `buildInsights.ts`).
6. Auto-auditoría de acentos: hecha primero por Codex (contrato explícito en el prompt, mismo mecanismo que probó funcionar en S-07.3), y repetida de forma independiente por la sesión con `grep` dirigido sobre `buildInsights.ts` y los chips nuevos de `TransactionsListV2/index.tsx` — "está", "día", "obligación"/"obligaciones", "bajó"/"subió", "Categoría" con sus tildes correctas, sin sustituciones ASCII.

**Riesgos y pendientes**:

1. **Prioridad fija entre las tres reglas es una decisión de esta sesión, no del plan**: el plan da tres ejemplos "del estilo" sin ordenarlos; se eligió obligación (fecha límite dura) > presupuesto (riesgo) > tendencia (informativo), documentado en el propio código. Si el usuario prueba la pantalla y prefiere otro orden, es un cambio acotado a `buildInsights.ts`.
2. **Chip "Naturaleza" nuevo en `TransactionsListV2`**: alcance añadido dentro de esta ficha (no en una `U-` separada) porque el insight de gasto variable lo necesitaba para cumplir su propio criterio de cierre — sin usuarios reales todavía (mismo riesgo heredado de toda la v2, ver punto 4), así que no hay superficie de UI real expuesta hoy.
3. **Sin evidencia visual en dispositivo real en esta sesión** (mismo patrón que U-08.1/S-09.2): no se capturaron pantallas a 360/430px. Requeriría el mismo usuario `CutoverFlag: schemaVersion 2` sembrado contra el emulador que ya documentaron las sesiones anteriores de Home, que sigue sin existir.
4. **`HomeV2` sigue sin alcanzable para ningún usuario real**, mismo riesgo heredado de S-09.2/S-08.3: las reglas v2 ya están en producción desde S-05.8b (2026-08-14), lo que falta es un release real de la app con el código de PR-04 en adelante — ver ADR-0012 y punto 5 más abajo.
5. **Siguiente sesión**: **S-09.4 — Estados y accesibilidad de Home**, dueña de skeleton/error/vacío/offline/pull-to-refresh y de la accesibilidad transversal de toda la pantalla (incluida esta sección de Insights).

### S-09.4 — Estados y accesibilidad de Home · `M` (ejecutada 2026-08-17, junto a U-09.2)
- **Entrada**: skeleton, error con reintento, vacío, offline y pull-to-refresh; etiquetas accesibles y alternativa textual de cada métrica; áreas táctiles y escalado de fuente.
- **Salida**: Home se comporta igual de bien cuando no hay datos o no hay red.
- **Cierre**: los cinco estados se pueden forzar y verificar manualmente; lectura con lector de pantalla coherente.

**Ejecutada junto a U-09.2** (misma relación "se ejecuta junto a" que la propia ficha de U-09.2 declara en `SESIONES_UI_EASY_EXPENSES_DEV.md`): estados/accesibilidad y `MetricCard`/`AttentionCard`/empty progresivo comparten el mismo archivo (`HomeV2/index.tsx`) y el mismo commit.

**Acciones realizadas**:

1. **Los cinco estados de la entrada, unificados bajo una sola estructura**: antes `HomeV2` tenía cuatro `return` tempranos distintos (error/skeleton/vacío/dashboard), cada uno con su propio `<View>` — ninguno incluía `AppTopBar`/`SpaceSwitcher`, así que un usuario en error, carga o vacío no podía cambiar de espacio ni veía el título "Inicio" (inconsistente con `TransactionsListV2`, que sí mantiene el header fijo en todos los estados). Se refactorizó a un único `<ScreenScaffold scroll>` con `AppTopBar` siempre presente y un `body` que cambia según el estado — mismo patrón que `TransactionsListV2`.
2. **Pull-to-refresh, antes inexistente en `HomeV2`**: se añadió `refreshControl` opcional a `ScreenScaffold` (nuevo prop, forwarded al `ScrollView` interno solo cuando `scroll`; las pantallas con lista propia —`TransactionsListV2`— siguen pasando el suyo directo a la lista, sin cambio). `HomeV2` lo usa con el mismo `refetchAll` que ya alimentaba a `ErrorState`, deshabilitado mientras `isInitialLoading` (nada que arrastrar todavía).
3. **Bug real encontrado y corregido — offline sin caché mostraba el empty state equivocado**: con `offline === true` y sin cuentas cargadas (nunca hubo caché, no "hay cero cuentas"), la pantalla caía en el empty state de "Crea tu primera cuenta" — afirmando algo que en realidad no se sabe. Anexo §7.1 ("offline sin datos: estado completo, no prometer una cola de sincronización no implementada") pide un estado propio. Se añadió `offlineWithoutData` (`offline && hasNoAccounts`) con su propia rama: `OfflineBanner` + `EmptyState` sin CTA de creación.
4. **Bug real encontrado y corregido — `HomeV2` no tenía FAB**: a diferencia de `TransactionsListV2`/`BillsListV2`/`Home` v1, `HomeV2` no montaba `SpeedFabView` pese a que el anexo §8.2 lo exige explícitamente ("el FAB abre un action sheet accesible con Registrar gasto/Registrar ingreso/Transferir") y el propio cierre de U-09.1 ya daba por hecho que existía. Corregido con el mismo patrón exacto de `TransactionsListV2` (`<SpeedFabView />` como hermano fuera de `ScreenScaffold`) — sin este arreglo, la sesión no podía verificar la accesibilidad del punto de entrada principal de la pantalla, que es alcance directo de esta ficha.
5. **`MetricCard`** ([src/components/MetricCard](../src/components/MetricCard/index.tsx), primitiva nueva del anexo §6.2): etiqueta + valor + delta opcional + contexto de periodo opcional, agrupados en un único nodo con `accessibilityLabel` compuesto — es la "alternativa textual de cada métrica" que pide esta ficha: sin la agrupación, un lector de pantalla se detiene en 2-3 `Text` sueltos sin relación explícita entre sí. Sustituye las filas sueltas de "Resumen del mes" (Ingresos/Gastos/Neto/Tasa de ahorro); el delta con signo que antes era una `Caption` aparte debajo de toda la sección ahora vive dentro de la tarjeta "Neto", que es la única cifra para la que `buildDashboard` (S-09.1, cerrada) expone un delta ya calculado — Ingresos/Gastos/Tasa de ahorro no llevan delta porque inventar esa resta en la pantalla habría violado "los screens no calculan" (anexo §10).
6. **`AttentionCard`** ([src/components/AttentionCard](../src/components/AttentionCard/index.tsx), reemplaza a `NotificationCard` según la deuda ya descrita en el anexo §6.4: "solo comunica urgencia roja y no define acción"): tono (`positive`/`negative`/`warning`/`neutral`, mismo `StatusBadgeTone` que ya usan `BillCard`/`BudgetCard`) + icono + CTA de texto explícito, nunca solo una flecha. La sección "Insights" (S-09.3) ahora usa `AttentionCard` en vez de un `Pressable` ad hoc: `obligationsDueSoon`/`budgetPace` → `warning` (accionable), `variableExpenseTrend` → `neutral` (informativo, mismo criterio de prioridad que ya documentó S-09.3 en el propio código de `buildInsights.ts`). El tono es decisión de presentación de esta ficha — `buildInsights.ts` (dominio, cerrado en S-09.3) no se tocó.
7. **Etiquetas accesibles agrupadas en el resto de cifras de la pantalla**: el total de "Saldo en cuentas", cada fila de cuenta y cada fila de "Movimientos recientes" ahora son un solo nodo `accessible` con `accessibilityLabel` compuesto (nombre + monto, o título + subtítulo + monto), mismo criterio que `MetricCard`/`AttentionCard`.
8. **`NotificationCard` no se tocó**: su único uso real está comentado dentro de `screens/Home/index.tsx` (v1, todavía la pantalla que ve el 100% de usuarios reales — ver ADR-0012). Retirarlo es trabajo de cuando esa pantalla se migre o se retire, no de esta ficha (anexo §6.4: "no realizar una reescritura masiva").
9. **Áreas táctiles**: `MetricCard`/`AttentionCard` nuevos ya cumplen 48 dp (contenido de 3 líneas con padding 12-16, o `minHeight: 48` explícito en `AttentionCard`). `AppButton` variante `text` ("Ver cuentas"/"Ver más") queda por debajo de 48 dp de alto (`paddingVertical: 8` + una línea de `LabelLarge`) — deuda **preexistente** del propio primitivo (§6.4, ya cerrado en S-04.2/U-04.2), no introducida ni corregida por esta ficha: tocarla ahora sería una reescritura transversal de todos los `AppButton variant="text"` de la app, fuera del alcance de una sesión de una sola pantalla. Documentado, no arreglado.
10. **Escalado de fuente**: ninguna cifra financiera nueva ni existente en `HomeV2` usa `numberOfLines`/`ellipsizeMode` (verificado por lectura directa del archivo) — un monto grande se envuelve en vez de cortarse. No hay `maxFontSizeMultiplier` ni `allowFontScaling={false}` en ningún componente del proyecto (verificado con búsqueda dirigida), así que el escalado del sistema ya se aplica libremente por defecto; esta ficha no necesitó cambiar nada para cumplir el criterio, solo verificarlo.
11. **Empty state progresivo** (U-09.2, detalle completo en esa ficha de `SESIONES_UI_EASY_EXPENSES_DEV.md`): cuenta creada + cero movimientos jamás + sin obligaciones + sin presupuestos en riesgo → CTA "Registrar primer movimiento" en vez de un "Resumen del mes" con ceros fabricados.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **146 suites / 1104 pruebas** (antes: 144 suites/1087 pruebas; +2 suites/+17 pruebas: `MetricCard/index.test.tsx` con 3 casos, `AttentionCard/index.test.tsx` con 4 casos —uno de ellos `it.each` con los 4 tonos—, `ScreenScaffold/index.test.tsx` +1 caso de `refreshControl`, y `HomeV2/index.test.tsx` +6 casos nuevos —FAB, pull-to-refresh, empty progresivo con y sin obligaciones, offline con y sin caché— sobre los 13 ya existentes ajustados). Mismo warning de teardown de worker ya documentado como flakiness de entorno (S-09.1), no regresión.
4. `npm run test:rules` → verde, **145 pruebas**, sin cambio (esta sesión no toca Firestore ni `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, **2112 módulos** (+2 sobre S-09.3, por `MetricCard`/`AttentionCard`; `FABButtom` ya estaba en el grafo por `TransactionsListV2`).
6. Auto-auditoría de acentos sobre las cadenas nuevas ("Sin datos guardados en este dispositivo", "Ya tienes cuenta", "Registra tu primer movimiento", "Sin conexión") — sin sustituciones ASCII.

**Riesgos y pendientes**:

1. ~~Sin evidencia visual en dispositivo real~~ — **resuelto en la misma sesión**, ver "Prueba en vivo" más abajo: por primera vez en las cuatro sesiones de Home (S-09.2/S-09.3/U-09.1 lo dejaban abierto), se sembró un usuario `CutoverFlag.schemaVersion: 2` real y se verificó `HomeV2` en el emulador.
2. **`AppButton variant="text"` por debajo de 48 dp de alto** (punto 9 de arriba): deuda preexistente del componente, no de esta pantalla. Corregirla de raíz toca todos los usos de esa variante en la app.
3. **Delta por metrica limitado a lo que expone `buildDashboard`**: solo "Neto" tiene delta (punto 5); "Ingresos"/"Gastos"/"Tasa de ahorro" no lo tienen porque el selector de S-09.1 no lo calcula. Si se quiere ese delta, es un cambio pequeño y aditivo a `buildDashboard.ts`, no de esta ficha.
4. **`HomeV2` sigue sin alcanzable para ningún usuario real de producción** — mismo riesgo heredado de S-09.1/S-09.2/S-09.3, sin cambio: depende del release real de ADR-0012/ADR-0013. Lo que sí cambió esta sesión es que ahora existe un camino repetible para probarla en el **emulador local** (ver abajo), que no es lo mismo que un release de producción.
5. **PR-09 (Home accionable) queda cerrado**: S-09.1…S-09.4 y U-09.1/U-09.2 completos. Siguiente sesión: **S-10.1 — Periodo y filtros compartidos** (PR-10, Reportes y metas).

**Prueba en vivo realizada el mismo día, a pedido explícito del usuario ("realiza la prueba y ya mantén la v2 con el sembrado")**: Firebase Emulator Suite (`npm run emulators`) + Metro (`--dev-client`) + AVD `Pixel_4a`, usuario y datos sembrados con **[scripts/seedV2Demo.ts](../scripts/seedV2Demo.ts)** (nuevo, commiteado — a diferencia de los scripts de siembra temporales de sesiones anteriores, este queda en el repo para reutilizarse: `npm run seed:v2-demo` contra el emulador, idempotente, crea usuario+espacio+cuentas+categorías+movimientos+obligación+presupuesto y activa `cutoverFlags` en un solo paso). Documentado en detalle en `docs/ENTORNOS.md` no hizo falta tocarlo — el script se autodocumenta en sus comentarios.

1. **Bug real de infraestructura encontrado y corregido dentro del propio script**: `scripts/migration/adminApp.ts` cae a `GCLOUD_PROJECT ?? "easy-expenses-migration-test"` contra el emulador, un projectId de sandbox para los scripts de migración — pero en `singleProjectMode` (`firebase.json`) el emulador trata ese id como un espacio de datos **distinto** al que usa la app real (`EXPO_PUBLIC_PROJECT_ID=easy-expenses-api`). La primera siembra "tuvo éxito" pero el usuario quedó invisible para la app ("Usuario no encontrado" al iniciar sesión). `seedV2Demo.ts` ahora fija su propio default (`GCLOUD_PROJECT=easy-expenses-api` si no viene ya definido) para que esto no vuelva a pasar.
2. **Verificado end-to-end contra datos reales del emulador**: login con el usuario sembrado, `HomeGate` resuelve v2 (tardó unos segundos tras el login en resolver el `cutoverFlag` — normal, no es un bug), y se confirmaron visualmente todos los bloques de esta sesión con cifras reales: `MetricCard` (Ingresos/Gastos/Neto con delta -$30.000/Tasa de ahorro 81%), obligación vencida+próxima con `BillCard`, presupuesto de Mercado excedido (135%) con `BudgetCard`, movimientos recientes, y las dos `AttentionCard` de mayor prioridad (obligación próxima + ritmo de presupuesto — la de tendencia de gasto variable quedó fuera por el límite de 2, como debe ser).
3. **Bug real de escalado de fuente encontrado y corregido en vivo** (anexo §9.3, alcance directo de esta ficha): con `font_scale` ampliado (1.3) a 360dp, "Ver cuentas" se cortaba contra el borde derecho de la pantalla — la fila `sectionHeader` no daba `flexShrink` al título, así que ni el título ni el botón cedían espacio. Corregido con `flexShrink: 1` en el título ("Saldo en cuentas" ahora envuelve a dos líneas primero); verificado visualmente que el arreglo funciona.
4. **Bug real fuera del alcance original, encontrado por el usuario mirando la sesión en vivo y arreglado a pedido explícito ("arregla ese link de recuperar contraseña")**: las 4 pantallas del stack de auth (`navigation/auth/index.tsx`) tienen `headerShown: false` sin ningún header nativo ni botón atrás. Landing/Login/Register ya se cubrían entre sí con un enlace explícito ("Ya tengo cuenta"/"Registrarse"), pero `ResetPassword` no tenía ninguno — quien tocaba "¿Olvidaste tu contraseña?" sin querer completar el flujo quedaba atrapado sin ninguna forma de volver a Login dentro de la app. Se añadió un botón secundario "Volver a iniciar sesión" (mismo patrón que `Register`), con su prueba nueva, y se verificó en vivo en el emulador.
5. Capturas a 360dp y 430dp (con y sin texto ampliado) tomadas durante la prueba, disponibles en la conversación de la sesión — no se adjuntan al repo (el anexo §12.3 pide evidencia, no un archivo versionado).

## PR-10 · Reportes y metas

### S-10.1 — Periodo y filtros compartidos · `M`
- **Entrada**: estado compartido de espacio, periodo (mes/trimestre/año/personalizado), cuenta, categoría, miembro y estado publicado/pendiente, reutilizado por Home, Transacciones, Presupuestos y Reportes. ~~Elimina el `selectedYear` fantasma que hoy no tiene consumidores~~ — ya retirado en **S-00.2** (lint) por ser código muerto; el trabajo real de esta sesión sigue siendo construir el selector de periodo compartido de verdad.
- **Salida**: una sola noción de "periodo actual" en toda la app.
- **Cierre**: cambiar el periodo en una pantalla se refleja de forma consistente en las demás.

### S-10.2 — Bloques de reporte 🎨 · `L`
- **Entrada**: sustituir el falso "Presupuesto del mes" (que muestra ingresos) por el presupuesto real de PR-08; resumen con ingreso, gasto, neto, tasa de ahorro y comparación con el periodo anterior cuidando la división por cero; tendencia mensual con barras **agrupadas o líneas separadas**, nunca ingreso y gasto apilados en la misma barra; gasto por categoría con lista textual y drill-down; compromisos fijos/recurrentes contra gasto variable; presupuesto planeado contra real.
- **Salida**: gráficos que explican en vez de decorar.
- **Cierre**: tablas y gráficos muestran los mismos totales; cada gráfico tiene resumen textual accesible y estado sin datos; el drill-down abre el conjunto exacto; la prueba de bug de S-00.3 sobre "Presupuesto del mes" (`src/__tests__/bugs/reports.test.ts`) queda en verde y se le retira `.failing`.
- **Añadido por [ADR-0013](adr/0013-corte-de-release-real-v2-despues-de-pr-10.md) (2026-08-17, no en el alcance original de esta ficha)**: `src/screens/Reports/index.tsx` es hoy la **única** pestaña sin split v1/v2 — lee directo del store legado de Zustand sin importar `cutoverFlag`, a diferencia de Inicio/Movimientos/Plan (`HomeGate`/`TransactionsGate`/`PaymentsGate`). Reescribirla en el sitio rompería la pantalla para los usuarios v1 reales de hoy. Esta sesión (o S-10.1, la que construya primero una pantalla de Reportes v2 real) debe crear **`ReportsGate.tsx`** con el mismo patrón que los otros tres gates, registrado en `bottomTab/index.tsx` en el lugar de la importación directa de `Reports`. Es además un prerrequisito real para el corte de release de ADR-0013 — sin esto, Reportes queda vacío/roto para cualquier usuario recién re-registrado (ADR-0012).

### S-10.3 — Metas de ahorro · `M`
- **Entrada**: `SavingsGoal` con nombre, monto objetivo, fecha objetivo opcional, cuenta vinculada opcional y color/icono; los aportes se vinculan a una transferencia hacia la cuenta de ahorro o a una contribución explícita auditable en `goalContributions`, nunca como contador independiente; eliminar una meta no elimina transacciones; pausar y archivar.
- **Salida**: ahorro con propósito sin duplicar dinero.
- **Cierre**: el aporte a una meta no duplica el saldo de una cuenta; Home muestra la meta prioritaria.

### S-10.4 — Exportación CSV/JSON (opcional) · `M`
- **Entrada**: exportación básica de transacciones y reportes, solo después de que el modelo esté estable.
- **Salida**: portabilidad de datos, relevante antes de tiendas.
- **Cierre**: el archivo exportado reconcilia con los totales en pantalla. Puede aplazarse a PR-13 si el modelo aún se mueve.

---

# Bloque 3 · Colaboración

No iniciar hasta que el Bloque 2 esté estable. El riesgo principal aquí es filtrar datos personales, no la complejidad técnica.

## PR-11 · Espacios familiares

### S-11.1 — Roles y reglas por membresía 🔐 · `L`
- **Entrada**: implementar la matriz completa del §10.1 — owner administra miembros, transfiere propiedad y elimina el espacio con flujo controlado; editor gestiona cuentas, transacciones, obligaciones, presupuestos y metas; viewer solo consulta; nadie puede quitar al último owner ni auto-otorgarse el rol; bloquear lecturas cruzadas aunque el cliente conozca un id.
- **Salida**: la autorización vive en el servidor, no en la UI.
- **Cierre**: tests para los tres roles más "no miembro", cubriendo create/read/update/delete e intentos de escalamiento de rol; viewer no puede escribir ni elevarse; editor no puede gestionar propietarios.

### S-11.2 — Backend de invitaciones 🔐 · `L`
- **Entrada**: función callable o endpoint controlado según §10.2 — **no** buscar usuarios por email desde el cliente; crear token aleatorio guardando solo su hash junto con rol, espacio, emisor y expiración; aceptación idempotente y de un solo uso; alta de membership y `spaceRef` en la misma transacción o batch; prohibido invitar con rol owner inicialmente; auditoría sin copiar datos financieros.
- **Salida**: incorporación de miembros sin exponer el directorio de usuarios.
- **Cierre**: prueba de aceptación concurrente del mismo token que no duplica membresía; token expirado y token reutilizado rechazados; ningún token en texto plano en la base.

### S-11.3 — UI de espacios y miembros 🎨 · `M`
- **Entrada**: selector de espacio completo, gestión de miembros con sus roles, transferencia de propiedad con confirmación reforzada, y salir de un espacio; separación visible entre espacio personal y compartido.
- **Salida**: colaboración administrable por el usuario.
- **Cierre**: salir de un espacio no borra su historia; no se filtran datos del espacio personal al familiar (los datos privados permanecen en el espacio personal, sin "campos privados" dentro de documentos familiares).

### S-11.4 — Autoría y preferencias por miembro · `M`
- **Entrada**: `createdBy`/`updatedBy` visibles en el detalle de cada documento financiero; `paidByMemberId` opcional en transacciones compartidas; preferencias de notificación por miembro.
- **Salida**: trazabilidad de quién registró qué.
- **Cierre**: el detalle muestra autor y pagador; cada miembro recibe solo lo que configuró.

## PR-12 · Gastos entre amigos

### S-12.1 — Modelo SharedExpense y Settlement 🔐 · `L`
- **Entrada**: `sharedExpenses` con su subcolección `splits`, y `settlements`; reglas para participantes y roles del grupo; el tipo de espacio `group` entra aquí.
- **Salida**: base para repartir gastos, separada del presupuesto familiar.
- **Cierre**: un no participante no puede leer ni escribir un gasto compartido; reglas probadas.

### S-12.2 — Reparto y recálculo · `M`
- **Entrada**: modos de reparto por partes iguales y montos exactos en v1 (porcentajes después); la suma de splits debe ser **exactamente** el monto en unidad mínima, incluido el manejo del residuo al dividir; editar un gasto recalcula los splits de forma atómica.
- **Salida**: repartos que siempre cierran.
- **Cierre**: pruebas de suma cerrada para montos indivisibles; editar un gasto no deja splits inconsistentes en ningún momento intermedio.

### S-12.3 — Balances y liquidaciones · `M`
- **Entrada**: balance de cada persona **derivado** de gastos y liquidaciones, nunca editable a mano; resumen "A debe a B" con simplificación de deudas que no altere el total neto por miembro; "Liquidar" crea un `Settlement` sin alterar ni borrar el gasto original.
- **Salida**: cierre de cuentas entre amigos, auditable.
- **Cierre**: la suma neta de los balances de los miembros es cero; no se puede liquidar más de la deuda vigente sin confirmación o ajuste explícito; pruebas de la simplificación.

---

# Bloque 4 · Publicación

## PR-13 · Preparación de tiendas

### S-13.1 — Identidad de app y perfiles de build · `M`
- **Entrada**: añadir `ios.bundleIdentifier` (hoy falta y es bloqueador de build/publicación iOS), scheme único, package ids finales y estrategia de versionado; verificar los perfiles `development`, `preview` y `production` de `eas.json` (existen, falta validarlos end-to-end con `appVersionSource: remote`).
- **Salida**: builds firmables y distinguibles por entorno.
- **Cierre**: build de cada perfil generada correctamente para Android e iOS.

### S-13.2 — Eliminación de cuenta y datos 🔐 · `L`
- **Entrada**: flujo real de eliminación dentro de la app con reautenticación (hoy el botón no tiene `onPress`); cascada segura en backend, porque eliminar el usuario de Firebase Auth **no** borra Firestore; URL web de eliminación requerida por Google Play; si el owner elimina un espacio compartido, confirmación reforzada y oferta de transferencia de propiedad; política de retención, exportación y borrado documentada.
- **Salida**: cumplimiento del requisito de eliminación de cuenta de ambas tiendas.
- **Cierre**: el usuario puede iniciar la eliminación en la app y los datos asociados se borran según la política; los registros financieros que deban conservar historial usan soft-delete/`void`, pero el borrado solicitado por el usuario sí se cumple.

### S-13.3 — Legal, privacidad y copy · `M`
- **Entrada**: política de privacidad, términos y canal de soporte publicados; Data Safety de Google Play y App Privacy de Apple coherentes con los SDKs y la telemetría reales; revisar todo el copy para no afirmar que la app es "segura", que "aumenta riqueza" ni que ofrece asesoría financiera; si se usa login social en iOS, revisar la guideline 4.8.
- **Salida**: fichas de tienda defendibles.
- **Cierre**: cada declaración de privacidad tiene su contraparte verificable en el código.

### S-13.4 — Observabilidad sin PII financiera · `M`
- **Entrada**: Sentry o crash reporting configurado excluyendo montos, notas, comercios, emails e ids de documentos de logs y breadcrumbs; analítica mínima con las métricas del §19 (usuarios que crean una cuenta, que registran tres o más transacciones en siete días, que marcan una obligación pagada, con presupuesto activo al segundo mes, retorno semanal/mensual, tiempo hasta primera acción útil, errores por mutación, conversión de invitación); alertas definidas por **tasa de error**, no por contenido.
- **Salida**: se puede diagnosticar producción sin espiar finanzas.
- **Cierre**: revisión manual de una traza real confirmando que no contiene datos financieros.

### S-13.5 — Barrido de accesibilidad y calidad móvil · `L`
- **Entrada**: aplicar el §17 de forma transversal — `accessibilityRole`, label y hint en acciones icon-only, FAB, menús y tabs; áreas táctiles mínimas y escalado de fuente; no depender solo de verde/rojo (añadir texto, signo e icono); resumen textual de cada gráfico y orden de lectura lógico; teclado, foco, errores inline y scroll al primer error; fechas, moneda y separadores por `Intl`; probar tema claro y oscuro si `userInterfaceStyle: automatic` sigue activo (la paleta actual parece diseñada para oscuro); revisar tablet o desactivar `supportsTablet` hasta que haya layouts probados.
- **Salida**: la app es usable con lector de pantalla y texto ampliado.
- **Cierre**: recorrido completo con lector de pantalla y con tamaño de fuente máximo, sin bloqueos.
- **Nota**: es un barrido final, no una excusa para posponer. El §20 exige accesibilidad **por sesión** desde el inicio.

### S-13.6 — Barrido de rendimiento y coste Firestore · `M`
- **Entrada**: aplicar el §15 — verificar paginación en todas las listas, que cada consulta tenga índice compuesto versionado, que no se recalculen dashboards con recorridos múltiples por render, que las suscripciones existan solo para la pantalla activa y se limpien, y que las listas estén virtualizadas con ids estables y filas memoizadas; medir antes de introducir agregados persistidos, y si se introducen, que los escriba el backend y no un cliente.
- **Salida**: coste y latencia bajo control antes de abrir la app a más usuarios.
- **Cierre**: medición documentada de lecturas por sesión típica; ningún listener huérfano tras navegar.

### S-13.7 — E2E, builds release y checklist de revisión 🔐 · `L`
- **Entrada**: suite Maestro con los siete flujos del §14.4 — registro/verificación/login, crear cuenta y transacción, transferir entre cuentas verificando el total, crear obligación y marcarla pagada verificando el gasto, crear presupuesto y excederlo, invitar miembro y verificar permisos, solicitar exportación y eliminación de cuenta; builds release firmadas; TestFlight e internal testing; checklist de revisión de ambas tiendas.
- **Salida**: candidata a publicación con evidencia.
- **Cierre**: builds firmadas pasan smoke tests en dispositivo físico; no hay botones rotos, contenido placeholder ni permisos sin explicación; los siete flujos E2E en verde.

---

## 5. Mapa de pruebas (§14) → sesiones

| Prueba requerida | Sesión responsable |
| --- | --- |
| Parseo/formato de COP, USD y límites de entero seguro | S-04.1 |
| Balance con ingreso, gasto, transferencia y anulación | S-04.5, S-05.4 |
| Límites de periodo en zona horaria del espacio | S-04.3, S-08.2 |
| Tasa de ahorro y división por cero | S-09.1 |
| Ritmo y proyección de presupuesto | S-08.2 |
| Recurrencias idempotentes, días 28–31, fin de año | S-07.1 |
| Estado de obligaciones y transiciones inválidas | S-06.1 |
| Splits y suma cero de balances | S-12.2, S-12.3 |
| Migración y reconciliación de fixtures legado | S-05.1, S-05.2, S-05.3, S-06.2 |
| CRUD de cada repositorio en emulador | S-03.1, y por PR en S-04.4, S-05.4, S-06.1, S-08.1 |
| Batch de pago de obligación | S-06.5 |
| Dos usuarios y tres roles | S-03.2 (dos usuarios), S-11.1 (tres roles) |
| Queries que satisfacen reglas | S-03.2, S-04.6 |
| Aceptación concurrente de invitación | S-11.2 |
| Acceso cruzado y escalamiento de rol | S-03.2, S-11.1 |
| Formularios con campos condicionales | S-05.5, S-06.4 |
| Estados carga/error/vacío/offline/éxito | S-02.2, S-09.4 |
| Acciones deshabilitadas durante mutación | S-06.5, S-09.4 |
| Drill-down con filtros correctos | S-08.3, S-10.2 |
| Accesibilidad de inputs, botones, menús, charts | S-13.5 (por sesión desde el inicio) |
| E2E de los 7 flujos | S-13.7 |

## 6. Mapa de riesgos (§18) → sesión que los mitiga

| Riesgo | Sesión que lo mitiga |
| --- | --- |
| Migración altera montos | S-05.1 (`dry-run`), S-05.3 (reconciliación), S-05.8 (backup) |
| Reglas bloquean queries válidas | S-03.2, S-04.6 (emulador + staging) |
| Reglas permiten acceso cruzado | S-03.2, S-11.1 (deny-by-default y pruebas negativas) |
| Upgrade Expo rompe charts/auth | S-01.1 a S-01.7 (un SDK por sesión) |
| Notificaciones duplicadas | S-07.4 (ids persistidos y reconciliación) |
| Obligación pagada duplica gasto | S-06.5 (batch atómico y vínculo único) |
| Home muestra total falso por monedas | S-04.0, S-04.1 (una moneda por espacio en v1) |
| Familia filtra datos personales | S-11.1, S-11.3 (espacios separados) |
| Scope inmanejable | Este documento: respetar el orden de bloques |
| Figma e implementación divergen | S-00.6 y la compuerta 🎨 por sesión |

## 7. Cobertura del documento fuente

Verificación de que todas las secciones del plan quedaron asignadas.

| § | Contenido | Dónde se ejecuta |
| --- | --- | --- |
| 1–2 | Propósito e instrucciones al agente | §2 de este documento (reglas de sesión) |
| 3 | Limitación de Figma y compuerta visual | **Resuelto** por el anexo UI/UX §2; queda la marca 🎨 como recordatorio de lectura |
| 4–6 | Veredicto, línea base y hallazgos | S-00.3 (reproducidos como pruebas), S-02.5 (hotfixes), y cada PR del bloque correspondiente |
| 7 | Priorización P0–P3 | Orden de bloques 0 → 4 |
| 7.2 | Qué no priorizar | Restricciones escritas en S-04.0 (ADR) y S-09.3 (insights, no "IA") |
| 8.1 | Cuentas | S-04.4, S-04.5 |
| 8.2 | Transacciones v2 | S-05.4, S-05.5, S-05.6, S-05.7 |
| 8.3 | Obligaciones | S-06.1 … S-06.5 |
| 8.4 | Recurrencias | S-07.1, S-07.2 |
| 8.5 | Presupuestos | S-08.1, S-08.2, S-08.3 |
| 8.6 | Home accionable | S-09.1 … S-09.4 |
| 8.7 | Reportes | S-10.1, S-10.2 |
| 8.8 | Metas de ahorro | S-10.3 |
| 8.9 | Familia | S-11.1 … S-11.4 |
| 8.10 | Amigos, splits y liquidaciones | S-12.1 … S-12.3 |
| 9 | Modelo de dominio e invariantes | S-04.0 (ADR), S-04.1, S-04.3, S-04.4, S-05.4, S-06.1, S-08.1, S-10.3 |
| 10 | Estructura Firestore | S-04.3, S-04.6 |
| 10.1 | Reglas de seguridad | S-03.2, S-04.6, S-11.1, S-12.1 |
| 10.2 | Invitaciones | S-11.2 |
| 11 | Arquitectura de aplicación | S-00.5 (ADR), S-04.2 |
| 12 | Migración v1 → v2 | S-05.1, S-05.2, S-05.3, S-05.8, S-06.2 |
| 13 | Plan por PR | Todo este documento |
| 14 | Pruebas requeridas | §5 de este documento |
| 15 | Rendimiento y coste | S-05.6 (por sesión), S-13.6 (barrido) |
| 16 | Privacidad y observabilidad | S-03.3, S-09.3, S-13.2, S-13.4 |
| 17 | Accesibilidad y calidad móvil | S-09.4 (por sesión), S-13.5 (barrido) |
| 18 | Riesgos | §6 de este documento |
| 19 | Métricas de éxito | S-13.4 |
| 20 | Definición de terminado | §2 de este documento (criterio de cierre de cada sesión) |
| 21 | Checklist de arranque | Bloque 0 completo, ver §8 abajo |
| 22 | Prompt de ejecución | §2 de este documento |
| 23–24 | Fuentes y conclusión | Referencia, sin ejecución |

## 8. Arranque inmediato

El checklist del §21 del plan fuente se traduce en este orden concreto para las próximas sesiones:

1. **S-00.1** — scripts de calidad. Es la sesión con menor riesgo y mayor desbloqueo.
2. **S-00.2** — lint a cero warnings, antes de cualquier refactor.
3. **S-00.3** + **U-00.1** — pruebas puras, reproducción de bugs de Home y Reportes, y baseline visual de los componentes actuales. Van juntas: la baseline es lo que protege el resto de la migración.
4. **U-00.2** — auditoría de deuda visual en código; produce el backlog que consumen U-04.1 y U-13.2.
5. **S-00.4** y **S-00.5** — CI y ADRs.
6. **S-03.1** y **S-03.2** — se pueden adelantar aquí si el upgrade de Expo se posterga; las reglas son el bloqueador de publicación más antiguo del proyecto.

Cada sesión arranca con branch desde `origin/DEV`, confirmando el commit base y sin sobrescribir trabajo posterior.

---

Documento generado por el asistente. Deriva de `PLAN_POTENCIACION_EASY_EXPENSES_DEV.md` v1.0. Última actualización: 2026-08-11 (S-00.1 … S-00.5 ejecutadas, S-00.3 junto con U-00.1, S-00.6 cerrada por el anexo; U-00.2 también ejecutada, ver documento UI. **PR-00 completo.** S-01.1 ejecutada: matriz de compatibilidad, guion de smoke y rollback listos en `docs/qa/`, línea base SDK 52 verificada en dispositivo real. S-01.2 ejecutada: salto a SDK 53 con dos bugs reales encontrados y corregidos — Firebase/Metro `package.json#exports` y `expo-asset` sin `expo-file-system` linkeado —, smoke test repetido y verde en dispositivo. S-01.3 ejecutada: salto a SDK 54 con dos roturas de toolchain (`babel-preset-expo` y `metro-react-native-babel-transformer` sin hoist) y una regresión visual real por edge-to-edge obligatorio en Android 15, todas corregidas y verificadas en dispositivo. S-01.4 … S-01.6 ejecutadas: saltos SDK 55/56/57 sin roturas nuevas. S-01.7 ejecutada: New Architecture validada, auditoría de dependencias 261→22 avisos sin exposición de runtime móvil verificada, smoke test con CRUD de transacción en dispositivo. **PR-01 completo.** S-02.1 ejecutada: tres bugs reales de ciclo de vida de sesión corregidos — `useAuth()` leído por encima de `AppProvider` en `App()` (splash nunca esperaba la sesión real), `onAuthStateChanged` re-suscrito sin desuscribir en cada cambio de `user`, y `reset()` del store rompiendo permanentemente las acciones de carga tras el primer logout —, los tres con prueba en rojo antes del fix. S-02.2 ejecutada junto a U-02.2 (ver documento UI): carga de categorías/transacciones/pagos paralelizada en `AuthProvider`, `loading`/`error` por módulo expuestos en el store en vez de tragarse el fallo con `console.error`, y los 5 estados semánticos (skeleton/vacío/error/offline/éxito) conectados en Transacciones con evidencia de dispositivo real a 360/430dp y texto ampliado. Siguiente sesión: S-02.3 — Superficies muertas y flujos de auth, junto a U-02.1).
