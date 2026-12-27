# Easy Expenses: desglose por sesiones de la capa UI/UX

Documento operativo derivado de [ANEXO_UI_UX_EASY_EXPENSES_DEV.md](ANEXO_UI_UX_EASY_EXPENSES_DEV.md) (v1.0, 2026-08-10).

Complementa a [SESIONES_POTENCIACION_EASY_EXPENSES.md](SESIONES_POTENCIACION_EASY_EXPENSES.md), que desglosa el plan técnico principal en 70 sesiones `S-PP.N`. Aquí se añaden **32 sesiones `U-PP.N`** con el trabajo de UI que el anexo introduce y que no cabe dentro de una sesión de dominio.

**No es una secuencia paralela.** El anexo lo prohíbe explícitamente en su §11: las sesiones `U-` viven dentro del mismo PR que las `S-` y se intercalan con ellas. `U-05.3` es trabajo del PR-05, igual que `S-05.4`.

---

## 1. Qué cambia ahora que el Figma es accesible

El plan principal se escribió con el Figma bloqueado (§3: "el archivo devolvió una restricción de acceso que exige permiso de edición"). El anexo auditó un archivo que **sí** permite inspección: una página `Diseño`, siete secciones, 2.154 nodos.

Consecuencias directas sobre el desglose anterior:

| Antes (sesiones `S-`) | Ahora |
| --- | --- |
| **S-00.6** era "conseguir acceso a Figma e inventariar", bloqueante para cinco sesiones y dependiente de un tercero | **Cerrada por el anexo.** Se reemplaza por U-00.1 y U-00.2 (baseline y auditoría de deuda visual **en código**, que el anexo no cubre) |
| La marca 🎨 significaba "bloqueado hasta obtener acceso" | Ahora significa "leer las secciones del anexo que aplican al módulo y citar los nodos Figma antes de tocar composición" |
| No había contrato visual: cada sesión de UI decidía sola | El anexo fija tokens, tipografía, espaciado, primitivas, estados y criterios de aceptación por pantalla |

### 1.1 Archivo Figma vigente

**Único archivo válido** (confirmado por el usuario el 2026-08-10):

```text
https://www.figma.com/design/pkfMsy5EgYQdEnBidoRzDz/Easy-Expenses?node-id=0-1
```

Reemplaza a `D2fxWITsB58JZeb0EbPgcg`, que era el inaccesible citado en la v1.0 del plan principal y que ya quedó corregido allí. Todos los `node-id` de este documento y del anexo pertenecen al archivo vigente. Si aparece una referencia al archivo antiguo en cualquier documento o PR, es un error y se corrige.

### 1.2 Regla de precedencia (anexo §1.1)

El Figma es referencia de **identidad visual**, no autoridad sobre datos. Cuando un frame muestre un concepto que el nuevo modelo reemplaza, manda el plan técnico. Casos ya identificados que **no** se replican aunque estén diseñados:

- "Fuente de pago" basada en categorías de ingreso → debe usar cuentas.
- "Presupuesto mensual" mostrando el total de ingresos → debe consumir presupuesto real.
- "Saldo disponible" como ingreso histórico menos gasto → debe representar saldos de cuentas.
- Botones de Google y Apple mientras no funcionen.

Toda desviación frente a Figma se registra en el PR. Nunca se corrige en silencio.

---

## 1.3 Skills de apoyo (añadido 2026-08-15)

Dos skills de Claude Code instaladas el 2026-08-15 (`ui-ux-pro-max`, búsqueda local de patrones
UI/UX; `vercel-react-native-skills`, reglas de React Native/Expo) apoyan — nunca sustituyen — al
anexo. `design-system/easy-expenses/MASTER.md` documenta la primera pasada de diseño reconciliada
contra este proyecto (qué aplica y qué no de la salida genérica de la skill). Para cada sesión `U-`
pendiente, [SKILLS_UI_UX_EASY_EXPENSES_DEV.md](SKILLS_UI_UX_EASY_EXPENSES_DEV.md) indica la
consulta concreta a lanzar contra cada skill y el archivo de regla a leer, en vez de reinventarla
al retomar la sesión.

## 2. Qué NO está en este documento

Este documento **no repite** el contenido normativo del anexo. Los tokens, la tipografía, el espaciado, los contratos de componentes, los copys, las tablas de estados y los criterios de aceptación por pantalla viven **solo** en `ANEXO_UI_UX_EASY_EXPENSES_DEV.md`, que es la fuente de verdad visual. Aquí únicamente se agenda el trabajo y se cita la sección del anexo que lo gobierna.

Regla operativa: si un dato visual aparece en los dos archivos, manda el anexo y este documento se corrige. Al iniciar cualquier sesión `U-` se lee primero la sección del anexo citada en ella.

**Por qué hacen falta sesiones de fundamentos**: la auditoría del anexo (§2.2) encontró 0 variables de Figma, 0 estilos tipográficos locales, solo 51 de 468 textos vinculados a un estilo, 7 component sets con variantes tipo `yes/no` y descripciones vacías. **No hay design system que importar**: hay una paleta de 44 estilos de color y una identidad reconocible (§2.3). Todo lo demás se construye en código, y eso ocupa tiempo que alguien tiene que agendar.

---

## 3. Mapa de sesiones UI

| Bloque | PR | Sesiones UI | Foco |
| --- | --- | --- | --- |
| **0 · Base** | PR-00 | U-00.1, U-00.2 | Baseline visual y auditoría de deuda en código |
| | PR-01 | *(sin sesión propia)* | Smoke visual por salto, dentro de S-01.2 … S-01.6 |
| | PR-02 | U-02.1, U-02.2, U-02.3 | Auth/copy, estados semánticos, configuración |
| | PR-03 | *(sin sesión propia)* | Mapeo de errores de autorización, dentro de S-03.2 |
| **1 · Dominio v2** | PR-04 | U-04.1 … U-04.5 | Tokens, primitivas, selector de espacio, Cuentas |
| | PR-05 | U-05.1 … U-05.5 | Navegación, lista, formulario, detalle, filtros |
| | PR-06 | U-06.1 … U-06.3 | Plan/Obligaciones y confirmaciones |
| **2 · Valor** | PR-07 | U-07.1 | Permisos y recordatorios |
| | PR-08 | U-08.1 | Presupuestos |
| | PR-09 | U-09.1, U-09.2 | Inicio accionable |
| | PR-10 | U-10.1 … U-10.3 | Reportes, gráficos accesibles y metas |
| **3 · Colaboración** | PR-11 | U-11.1, U-11.2 | Espacios, miembros y UI por rol |
| | PR-12 | U-12.1 | Splits y liquidaciones |
| **4 · Publicación** | PR-13 | U-13.1 … U-13.4 | Tema, responsive, accesibilidad y QA visual |

### 3.1 Dependencias internas del track UI

```text
U-00.1 baseline ──> (protege todo lo demás)
U-00.2 auditoría ──> alimenta U-04.1 y U-13.2

U-04.1 tokens ──┬──> U-04.2 primitivas de acción ──> todas las pantallas
                └──> U-04.3 primitivas de campo ──> U-04.5, U-05.3, U-06.2, U-08.1

U-04.4 selector de espacio ──> U-09.1, U-11.1, U-11.2
U-05.1 navegación ──> U-05.2, U-06.1
U-06.3 confirmaciones ──> U-11.2, U-13.2
U-10.2 AccessibleChart ──> U-09.2, U-13.3
```

**Cuello de botella**: `U-04.1` (tokens) y `U-04.3` (primitivas de campo) bloquean casi todo el trabajo visual posterior. Si el Bloque 1 se retrasa, no adelantar pantallas: se reharían.

### 3.2 Retrabajo aceptado conscientemente

El anexo §11 asigna los estados semánticos a PR-02 y los tokens a PR-04. Eso implica que `U-02.2` construye `EmptyState`, `ErrorState` y `OfflineBanner` **antes** de que exista la capa de tokens, y `U-04.1` los re-tokeniza después. Es un segundo pase pequeño y deliberado: PR-02 necesita distinguir "sin registros" de "error de red" mucho antes de que llegue PR-04, y bloquear esa corrección durante cuatro PRs sería peor. Si PR-02 crece más de lo previsto, la alternativa es adelantar `U-04.1` como módulo inerte (crear `shared/theme/` sin consumidores) y que `U-02.2` ya nazca tokenizado.

---

# Bloque 0 · Base

## PR-00 · Baseline visual

Regla del anexo §11 para PR-00: **tests y snapshots, sin rediseño**.

### U-00.1 — Baseline visual y tests de componentes actuales · `M` (ejecutada 2026-08-10, parcial — ver bloqueo)
- **Entrada**: pruebas de componentes de los diez archivos con deuda identificada en el anexo §6.4 (`Typography`, `AppButton`, `AppTextInput`, `AppSelect`, `AppComboBox`, `AppDateField`, `TransactionCard`, `PaymentCard`, `NoData`, `NotificationCard`) y snapshots de las pantallas actuales tal como están hoy.
- **Salida**: red que detecta regresiones visuales cuando empiece la migración, tomada **antes** de tocar nada.
- **Cierre**: la suite pasa sobre el código actual sin modificarlo. Ningún snapshot se acepta "porque sí": cada uno se revisa una vez.
- **Se ejecuta junto a**: S-00.3.

**Aclaración de alcance**: no son snapshots de imagen (no hay renderizado a píxeles en este entorno). Son pruebas de estructura y datos con `react-test-renderer`: verifican qué texto, props y nodos produce cada componente/pantalla con datos de fixture controlados. Sirven exactamente para lo que pide el cierre — detectar una regresión de comportamiento cuando alguien toque estos archivos — pero no sustituyen una revisión visual real (capturas en dispositivo, §12.3 del anexo), que llega con cada PR que rediseñe pantalla.

**Acciones realizadas**:

1. **Diez componentes cubiertos**, uno por archivo, junto a su `index.tsx`: [Typography](../src/components/Typography/index.test.tsx), [AppButton](../src/components/AppButton/index.test.tsx), [AppTextInput](../src/components/Inputs/AppTextInput/index.test.tsx), [AppSelect](../src/components/Inputs/AppSelect/index.test.tsx), [AppComboBox](../src/components/Inputs/AppComboBox/index.test.tsx), [AppDateField](../src/components/Inputs/AppDateField/index.test.tsx), [TransactionCard](../src/components/TransactionCard/index.test.tsx), [PaymentCard](../src/components/PaymentCard/index.test.tsx), [NoData](../src/components/NoData/index.test.tsx), [NotificationCard](../src/components/NotificationCard/index.test.tsx). Cada archivo referencia el hallazgo concreto del anexo §6.4 que motiva su futura migración, sin corregirlo todavía (regla de PR-00: sin cambios de producto).
2. **Dos pantallas cubiertas** de las "actuales tal como están hoy": [Transactions](../src/screens/Transactions/index.test.tsx) y [Payments](../src/screens/Payments/index.test.tsx) (carga inicial/estado vacío/lista con datos; en Payments además la validación Yup de campos requeridos al enviar vacío).
3. **Tres gaps reales del entorno de Jest, diagnosticados y corregidos en `jest.config.js`** (proyecto `components`), ninguno tocaba código de producción:
   - `react-native-gifted-charts`/`gifted-charts-core` publican ESM puro sin build CJS; el patrón por defecto de `jest-expo` las trata como opacas y revientan el parseo. Se extendió `transformIgnorePatterns` para incluirlas.
   - El entorno de prueba de React Native (`react-native-env.js`) declara las condiciones de exports `['require', 'react-native']`. El paquete `firebase` no publica una rama `"react-native"` en su mapa de exports (`firebase/package.json#exports`), así que sin ajustar esto caía al branch `"default"`, que es ESM y no se transforma — cualquier prueba que tocara `@/src/utils` (casi todas) fallaba. Se añadió `testEnvironmentOptions.customExportConditions: ["require", "react-native", "node"]`.
   - `expo-font` resuelve su módulo nativo con `requireNativeModule('ExpoFontLoader')` (API nueva de `expo-modules-core`); el mock de `jest-expo` ~52 solo cubre el puente legado, así que `ExpoFontLoader.getLoadedFonts()` no es un array y **cualquier ícono de `@expo/vector-icons` revienta** (`loadedNativeFonts.forEach is not a function`), reproducible incluso con un `<MaterialIcons />` aislado, sin relación con esta sesión. Se creó [src/test/mocks/vectorIconsMock.tsx](../src/test/mocks/vectorIconsMock.tsx) (sustituye el ícono por un `Text` con el nombre del glifo) y se mapeó vía `moduleNameMapper`. Este gap bloqueaba prácticamente cualquier prueba de componente — 8 de los 10 archivos flagged usan `MaterialIcons`/`FontAwesome5` directa o indirectamente.
4. **Un patrón de fuga de temporizadores reales, encontrado y resuelto de forma consistente**: varios componentes (`AppButton`, `AppComboBox`, `TransactionCard`, `PaymentCard`, y las pantallas que los usan) animan con `Animated.timing(...).start()` — en algunos casos (`AppComboBox`, `MultiSelectWithChips`) desde un `useEffect` que corre en el primer montaje, no solo al interactuar. Sin intervención, ese timer real queda pendiente tras terminar el test y dispara **después** de que Jest desmonta el entorno del archivo, lo que no falla un test limpio sino que **tumba el proceso worker completo** ("Jest worker encountered N child process exceptions"), arriesgando arrastrar archivos no relacionados en la misma corrida. Se investigó la causa exacta con `AppComboBox` (ver commit): no bastaba con fake timers ni con acotar el mock por test — la causa real era no desmontar el árbol de una prueba antes de que `afterEach` restaurara el mock, dejando un efecto pendiente que disparaba ya con el mock original. Solución adoptada de forma consistente: `jest.spyOn(Animated, "timing")` con un stub síncrono activo para **todo el archivo** (`beforeAll`/`afterAll`, no por test) más `tree.unmount()` explícito al final de cada test que monta el componente. Documentado en cada archivo afectado, no oculto en un helper compartido, para que quede visible dónde y por qué hace falta.
5. **Infraestructura compartida para pruebas de pantalla**, en `src/test/` (no matchea `*.test.ts(x)`, no se ejecuta como prueba): [storeTestHelpers.ts](../src/test/storeTestHelpers.ts) (`resetStore`/`seedStore` sobre el Zustand real, sin mockearlo) y [navigationMock.ts](../src/test/navigationMock.ts) (sustituye `Navigation()` de `src/utils`, ya que `useNavigation()` exige un `Screen` real de React Navigation que no tiene sentido montar solo para una prueba aislada). Los tres servicios (`transactions`, `categories`, `payments`) se mockean siempre los tres juntos con factory explícita en cada prueba de pantalla: `store/index.ts` los importa los tres a nivel de módulo, y un `jest.mock(...)` sin factory igual ejecuta el módulo real una vez para inferir su forma — que a su vez importa `src/database` (Firebase + AsyncStorage), sin módulo nativo en este entorno.

**Bloqueo real, no escondido — Home y Reports quedan fuera de esta sesión**:

`DonutChartHome` y `StackedBarChart` (y por lo tanto las pantallas Home y Reports, que los usan) **no se pudieron renderizar** con `react-test-renderer` en este entorno. Tras arreglar el parseo ESM (punto 3), el render de `PieChart`/`BarChart` de `react-native-gifted-charts` falla con `Element type is invalid: expected a string ... but got: object`, consistente con un problema de interop ESM/CJS del *default export* tras la transpilación — no investigado a fondo porque el siguiente paso razonable (parchear la resolución de un export default de una librería de terceros) excede el alcance de "baseline sin tocar producto". Ninguno de los dos componentes está en la lista obligatoria de diez del anexo §6.4, así que no bloquean el cierre de esa parte, pero sí reducen la cobertura de pantallas de 4 a 2.

- **Siguiente paso explícito**: cuando alguna sesión necesite tocar Home o Reports (S-02.5 es la más próxima), decidir entre (a) investigar el interop ESM/default-export de `gifted-charts-core` lo suficiente para un mock dirigido, o (b) mockear `react-native-gifted-charts` completo (como se hizo con `@expo/vector-icons`) para las pruebas de esas dos pantallas. La opción (b) es más barata y consistente con el patrón ya usado en esta sesión.
- El área responsable es `jest.config.js` (proyecto `components`) más un mock nuevo en `src/test/mocks/`, mismo lugar que los tres gaps ya resueltos.

**Resultados de validación** (compartidos con S-00.3, mismo commit):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings** (se corrigió `import/first` en los dos archivos de pantalla: los `jest.mock(...)` se hoistean sobre los imports sin importar su posición textual, así que reordenar no cambia el comportamiento).
3. `npm run test:ci` → **verde**: 18 suites, 75 pruebas, dos proyectos. Verificado estable en **3 corridas consecutivas** completas (no solo una vez), dado el historial de fugas de temporizadores encontrado durante la sesión.
4. `npx expo export --platform android` → bundle sin errores.

**Riesgos y pendientes identificados**:

1. **Home y Reports sin baseline de pantalla** (bloqueo documentado arriba). Consecuencia directa: si S-02.5 modifica esas pantallas, no hay red de regresión estructural previa — solo las pruebas de bug de S-00.3 (que sí cubren la aritmética, copiada aparte) y revisión manual.
2. **`vectorIconsMock.tsx` sustituye la identidad visual del ícono** (nombre de familia perdido en las subrutas `@expo/vector-icons/MaterialIcons` — todas resuelven al mismo mock genérico). Suficiente para pruebas de estructura; si alguna prueba futura necesitara distinguir familia de ícono, hay que enriquecer el mock, no repetir el diagnóstico.
3. **La cobertura de interacción vía medición de layout queda fuera** en `AppComboBox` (abrir dropdown) y `PaymentCard`/`TransactionCard` (abrir menú contextual): ambos dependen de `ref.current.measure(...)`/`measureInWindow(...)`, que no disparan su callback en `react-test-renderer` al no haber layout real. Documentado inline en cada archivo afectado; no es un olvido.
4. El patrón de `Animated.timing` + `tree.unmount()` (punto 4 arriba) debería quedar como convención escrita para el resto del track UI, no solo repetido por archivo — candidato a nota en U-04.2 cuando se migren estos componentes a Pressable/estados reales, momento en el que la causa raíz desaparece y estos workarounds se pueden borrar.

### U-00.2 — Auditoría de deuda visual en código · `M` (ejecutada 2026-08-10)
- **Entrada**: el anexo audita el Figma; esta sesión audita el **código**. Inventariar en `src/`: anchos fijos `430` y posiciones absolutas derivadas del mockup; qué familias tipográficas se importan realmente y dónde (Sora, Work Sans, Inter, Rubik, Poppins); colores crudos escritos a mano fuera de una capa de tema; emojis usados como icono de categoría; y el detalle concreto de cada problema del anexo §6.4 con su ubicación exacta.
- **Salida**: backlog priorizado y cuantificado que consumen U-04.1, U-04.2, U-04.3 y U-13.2. Sustituye a la S-00.6 original.
- **Cierre**: cada ítem del inventario tiene archivo, línea y sesión asignada. Cero cambios de código en esta sesión.

**Método**: búsqueda exhaustiva en `src/` (grep de patrones + un script Node.js para el barrido Unicode de emojis, que no es fiable con `grep -P` en este entorno) más lectura directa de cada archivo señalado por el anexo §6.4 para confirmar el problema línea por línea. Cero archivos de producción modificados; solo esta ficha.

**1. Anchos fijos `430` y posiciones absolutas derivadas del mockup**

- **`width: 430` literal: cero coincidencias.** El código no copió el ancho de frame del Figma en ningún lugar — no es un ítem de backlog, es una confirmación de que este riesgo específico no está presente hoy. (Sí puede aparecer si alguien porta un layout del Figma sin adaptarlo; U-04.5 en adelante debe seguir vigilándolo, no hace falta backlog previo.)
- **13 archivos usan `position: "absolute"`.** La mayoría son overlays legítimos (tab bar, FAB, modal overlay a pantalla completa, indicador de tab activo con `left/right: "0%"`) que no dependen de una medida de mockup y no son deuda. Los que sí son relevantes:

  | Archivo:línea | Qué hace | Consumidor sugerido |
  | --- | --- | --- |
  | `AppComboBox/index.tsx:127-154` (`renderDropdown`) | Posiciona el dropdown con `buttonPosition.x/y` obtenido de `measure()` en vez de un sheet/menú anclado por layout | U-04.3 (ya listado en el anexo §6.4 para este archivo) |
  | `TransactionCard/index.tsx:179-183` y `PaymentCard/index.tsx:166-170` | Mismo patrón: menú contextual posicionado con `measureInWindow()` | U-05.4 (TransactionCard) y U-06.1 (PaymentCard → BillCard) |
  | `PaymentCard/styles.tsx:59-64` (`noteModal`) | Centra un modal con `top: "50%", left: "30%"` en vez de `justifyContent`/`alignItems: "center"` en el overlay — no escala con el tamaño de pantalla | U-06.1 |
  | `AppBarMenu/index.tsx:89-91`, `FABButtom/index.tsx:110-113`, `NotificationCard/index.tsx:69-71` | Offsets en píxeles sueltos (`top: 50`, `right: 20, bottom: 95`, `right: 5, top: "40%"`) que no usan la escala de espaciado | U-04.1 (una vez exista `spacing.ts`, revisar si estos valores caen en la escala `4,8,12,16,20,24,32,40,48` o quedan como excepción justificada) |
  | `FABButtom/index.tsx:58` | `width: 181` fijo para un divisor entre "Nuevo Ingreso"/"Nuevo Gasto" | U-04.2 (baja prioridad) |

**2. Familias tipográficas realmente importadas**

**Hallazgo favorable, no backlog**: el código ya usa **solo Sora**. `package.json` solo declara `@expo-google-fonts/sora`; `src/app/index.tsx:22-28` registra exactamente cinco pesos (`Sora_ExtraBold`, `Sora_Bold`, `Sora_SemiBold`, `Sora_Regular`, `Sora_Light`) y **todas** las 24 referencias a `fontFamily` en `src/` (`Typography/styles.tsx`, `AppTextInput`, `AppSelect`, `StackedBarChart`) usan exactamente esos cinco nombres — cero huérfanas, cero coincidencia de Work Sans/Poppins/Rubik/Inter fuera del Figma. La mezcla de cinco familias que documenta el anexo §2.2 es un problema del archivo de diseño, no del código: **no hay nada que migrar aquí**, solo mantener la disciplina cuando lleguen pantallas nuevas.

**3. Colores crudos fuera de la capa de tema**

`constants/colors.ts` es la única capa de tema hoy (sin variantes claro/oscuro, ver anexo §5.1). Coincidencias de `#RRGGBB`/`#RGB` fuera de ese archivo:

| Patrón | Archivos | Detalle | Consumidor sugerido |
| --- | --- | --- | --- |
| `shadowColor: "#000"` | `AppBarMenu`, `FABButtom`, `AppComboBox`, `MultiSelect`, `PaymentCard/styles.tsx`, `TransactionCard/styles.tsx`, `Transactions/index.tsx` (7 archivos) | Sombra iOS/Android, siempre negra independientemente del tema | U-04.1 — token `shadow.color` o política explícita de "las sombras no se tokenizan, quedan en negro a propósito" |
| Modal con fondo claro | `AppSelect/index.tsx:154` (`backgroundColor: "#fff"`) | Es el literal detrás del hallazgo del anexo §6.4 "modal blanco dentro del tema dark" — confirmado con línea exacta | U-04.3 |
| Botones de proveedor | `AppButton/ProviderButton/index.tsx:25,47,50` (`#334155`, `#fff`, `#000`) | Colores de marca de Google/Apple, no del tema de la app | Baja prioridad: **S-02.3/U-02.1 oculta estos botones** hasta que Google/Apple funcionen; si se reactivan, entran a U-04.1 en ese momento, no antes |
| Paleta de colores de categoría duplicada | `screens/Configuration/CreateCategory/index.tsx:122-130` (8 colores hardcodeados: `#FAFAFA`, `#37CAA0`, `#7667F9`, `#FD5EED`, `#FDA23B`, `#FD523B`, `#3BC3FD`, `#74DB6B`) vs. `store/index.ts:9-109` (`DEFAULT_CATEGORIES`, mismos tonos salvo `#74DB6B`) | Dos fuentes de verdad para "colores de categoría disponibles", parcialmente desincronizadas | U-02.3 (Configuración y categorías) — unificar en un solo catálogo antes de que PR-04/PR-05 dependan de él |

**4. Emojis como ícono de categoría**

**Cero coincidencias** (barrido Unicode completo de `src/`, no solo grep de ASCII). `AVAILABLE_ICONS` en `CreateCategory/index.tsx:17-30` y `DEFAULT_CATEGORIES` en `store/index.ts` usan nombres de Material Icons (`"work"`, `"trending-up"`, `"card-giftcard"`, etc.), no emojis. El hallazgo del anexo §6.4 ("uso de emojis para categorías junto con Material Icons") tampoco aplica al código actual — mismo caso que la tipografía: **no hay nada que migrar**, solo mantener el catálogo controlado cuando se amplíe (U-02.3).

**5. Detalle exacto de los diez problemas del anexo §6.4**

| Archivo | Hallazgo del anexo | Ubicación exacta confirmada | Consumidor |
| --- | --- | --- | --- |
| `Typography/index.tsx` | Fusiona estilos por spread, no arrays | Las 24 variantes (líneas 11-41) usan `{ ...styles.x, ...(StyleSheet.flatten(props.styles) \|\| {}) }` | U-04.1 |
| `AppButton/index.tsx` | `Animated.Value` en render; falta loading/disabled visual | Línea 17: `new Animated.Value(0)` dentro del cuerpo del componente (no `useRef`), recreado en cada render; `disabled` solo bloquea `onPress`, no cambia estilo | U-04.2 |
| `AppTextInput/index.tsx` | Color de texto = muted; ícono password sin label | Línea 65: `color: colors.textsAndIcons.dark` para el valor tecleado, mismo tono que el placeholder; ícono de mostrar/ocultar contraseña (líneas 83-87) sin `accessibilityLabel` | U-04.3 |
| `AppSelect/index.tsx` | Modal blanco en tema dark; sin búsqueda ni estado seleccionado robusto | Línea 154: `backgroundColor: "#fff"`; sin `TextInput` de búsqueda; el `FlatList` (líneas 105-119) no marca visualmente `item.value === value` | U-04.3 |
| `AppComboBox/index.tsx` | Posicionamiento manual por coordenadas | Líneas 46-67 (`measure`) y 127-154 (`Dimensions.get` + `buttonPosition`) | U-04.3 |
| `AppDateField/index.tsx` | Locale fijo `es-ES`; solo fecha; sin error/helper | Línea 38: `toLocaleDateString("es-ES", ...)` hardcodeado; `AppDateFieldProps` no declara `error` ni `helperText` | U-04.3 |
| `TransactionCard/index.tsx` | Trunca por longitud; modal y acciones compiten con el tap | Línea 117: `name.length > 15 ? slice(0,12)+"..." : name`; el `TouchableOpacity` de toda la tarjeta (línea 103) envuelve al `TouchableOpacity` del menú (línea 140) — táctiles anidados | U-05.4 |
| `PaymentCard/index.tsx` | Muestra `createdAt`, no vencimiento/estado | Línea 32: `const { amount, createdAt: date, name } = payment;` — nunca lee `expirationDate` | U-06.1 (BillCard) |
| `NoData/index.tsx` | No distingue vacío/carga/error/offline | Componente único con `icon`+`title`, sin prop de tono ni de acción (14 líneas de props, confirmado en `NoDataProps`) | U-02.2 |
| `NotificationCard/index.tsx` | Solo urgencia roja, sin acción | `styles.container` fija `colors.error.*` (línea 55/62); sin prop `onPress` ni variante de tono | U-06.1 (AttentionCard) |

**6. Hallazgo transversal no listado en el anexo (encontrado durante S-00.1/U-00.1, verificado aquí con grep dirigido)**: cinco componentes animan con `Animated.timing(...).start()` usando temporizadores reales — no solo `AppButton`. `MultiSelect` (`dropdownAnim`), `PaymentCard` y `TransactionCard` (`fadeAnim` del menú) y `AppComboBox` (`fadeAnim`) usan correctamente `useRef(new Animated.Value(0)).current` (no recrean el valor en cada render, a diferencia de `AppButton`), pero **`AppComboBox` y `MultiSelect` disparan la animación desde un `useEffect` que corre en el primer montaje**, no solo al interactuar — el mismo patrón que provocó los crashes de proceso worker documentados en el commit de U-00.1. Backlog: U-04.2 (AppButton, patrón general de `Animated`) y U-04.3 (AppComboBox); `MultiSelect` no tiene sesión propia todavía porque no está en la lista de diez del anexo — queda para cuando alguna sesión lo toque (Payments/Obligaciones, PR-06).

**Resultados de validación**: sesión de auditoría pura. `git status` confirma cero archivos de `src/` modificados; solo esta ficha y el índice de memoria. No aplica `tsc`/`lint`/`test`/`export` porque no hay cambio de código — se comparte igualmente al cierre para dejar constancia de que el árbol de trabajo sigue limpio.

**Riesgos y pendientes identificados**:

1. La tabla del punto 1 y el punto 6 son la referencia que U-04.1/U-04.2/U-04.3 deben releer antes de estimar alcance — evita que esas sesiones tengan que re-descubrir esto por su cuenta.
2. El hallazgo de colores de categoría duplicados (punto 3) es el único ítem de esta auditoría con riesgo de **divergencia de datos** (no solo visual): si se agrega un color a un lado y no al otro, el picker de `CreateCategory` y el catálogo por defecto del store dejan de coincidir. Vale la pena resolverlo en U-02.3 y no aplazarlo a PR-04.

## PR-01 · Sin sesión UI propia

El smoke visual por salto de SDK es un **criterio de cierre** de S-01.2 a S-01.6, no una sesión: tras cada salto, comparar Inicio, Movimientos, Plan y Reportes contra los snapshots de U-00.1 y no cambiar estilos salvo incompatibilidad forzada por el SDK. Toda diferencia se documenta en la sesión del salto.

## PR-02 · Corrección de superficie

### U-02.1 — Auth: copy, landing y flujos 🎨 · `M` (ejecutada 2026-08-11, junto a S-02.3)
- **Nodos**: `19:2382`, `19:2391`, `19:3239` (sección mal nombrada `Pagos` que en realidad contiene Landing, Registro e Inicio de sesión).
- **Entrada**: reemplazar "Alcanza tu objetivo financiero" y "aumentar su riqueza" por el copy del anexo §8.1 — título "Organiza tu dinero con claridad", descripción "Registra movimientos, anticipa pagos y controla tus presupuestos desde un solo lugar", CTA "Crear cuenta" y secundario "Iniciar sesión"; corregir la etiqueta `Contraseña` duplicada en Registro (los campos son correo, contraseña y confirmar contraseña); ocultar Google y Apple; corregir el enlace "¿Olvidaste tu contraseña?" y ampliar su área táctil; mostrar requisitos de contraseña antes del submit; añadir estados de verificación de correo, recuperación, sesión expirada, sin conexión y errores de Firebase mapeados a mensajes entendibles.
- **Salida**: entrada a la app sin promesas financieras ni controles inertes.
- **Cierre**: el teclado no cubre el CTA ni el error; los labels permanecen visibles y los placeholders no los sustituyen; VoiceOver/TalkBack anuncia label, error y la acción del icono de contraseña.
- **Se ejecuta junto a**: S-02.3.

**Acciones realizadas y resultados de validación**: detalle completo en la ficha de [S-02.3](SESIONES_POTENCIACION_EASY_EXPENSES.md#s-023--superficies-muertas-y-flujos-de-auth--m-ejecutada-2026-08-11-junto-a-u-021), mismo commit. Resumen de lo específicamente visual:

1. Landing: copy y CTAs reemplazados por el propuesto en el anexo §8.1.
2. Etiqueta "Contraseña" duplicada: revisada, no había duplicado real en el código vigente (los campos ya usan labels distintas).
3. Google/Apple ocultos en Login y Register.
4. Enlace de recuperación con el copy exacto "¿Olvidaste tu contraseña?" y `hitSlop` de 12dp.
5. Requisitos de contraseña ("Debe tener al menos 6 caracteres") visibles antes del submit en Registro.
6. Estados añadidos: correo sin verificar (banner en Login con el correo pendiente), recuperación con error real visible (bug de S-02.3 #2: `ResetPassword` no mostraba ningún error de Firebase), sin conexión (`auth/network-request-failed` mapeado en Login, Register y `handleResetPassword`) y accesibilidad del icono de contraseña (`accessibilityRole`/`accessibilityLabel` en `AppTextInput`, primitivo compartido). "Sesión expirada" **no** se implementó: no hay ningún punto del código que hoy dispare ese escenario de forma verificable (el único candidato, cambiar contraseña con sesión activa, se retiró junto con `NewPassword` por no ser alcanzable) — queda documentado como pendiente sin trigger conocido, no como olvido.
7. Criterio de cierre de accesibilidad (VoiceOver/TalkBack anuncia label, error y acción del icono de contraseña): cubierto por prueba de componente (`AppTextInput/index.test.tsx`), no verificado con lector de pantalla real en dispositivo — ver riesgo de evidencia visual pendiente en la ficha de S-02.3.

Validación compartida con S-02.3: `tsc` 0 errores, `lint:ci` 0 warnings, `test:ci` verde (30 suites/120 pruebas), `expo export` sin errores. **Sin capturas 360/430dp**: no se inició Metro/emulador en esta sesión (instrucción vigente de no arrancar la consola de desarrollo sin autorización); queda como siguiente paso explícito.

### U-02.2 — Estados semánticos globales · `M` (ejecutada 2026-08-11, junto a S-02.2)
- **Entrada**: dividir `NoData` (que hoy no distingue vacío, carga, error ni offline) en los primitivos del anexo §6.1: `EmptyState`, `ErrorState`, `OfflineBanner` y `Skeleton`; implementar la matriz de comportamiento del §7.1 — skeleton en primera carga y nunca "sin datos" mientras la query esté pendiente, refresh que conserva el contenido anterior, offline con caché que muestra fecha de última actualización si se conoce, offline sin datos que **no** promete una cola de sincronización inexistente, y mutación en curso que deshabilita el CTA conservando los valores del formulario. Copys base del anexo §7.1.
- **Salida**: la app deja de convertir un error de red en una lista vacía.
- **Cierre**: los cinco estados se pueden forzar manualmente en al menos un módulo; ningún texto promete sincronización no implementada.
- **Se ejecuta junto a**: S-02.2. Ver §3.2 sobre el re-tokenizado posterior.

**Acciones realizadas** (detalle completo en la ficha de [S-02.2](SESIONES_POTENCIACION_EASY_EXPENSES.md#s-022--carga-inicial-errores-y-estados--m), que documenta el store/AuthProvider; aquí solo la parte visual):

1. Cuatro primitivos nuevos, cada uno con test propio: [EmptyState](../src/components/EmptyState/index.tsx), [ErrorState](../src/components/ErrorState/index.tsx), [OfflineBanner](../src/components/OfflineBanner/index.tsx), [Skeleton](../src/components/Skeleton/index.tsx). `NoData` **no se tocó**: sigue en Payments (fuera de alcance, migra en PR-06) — coherente con "no realizar una reescritura masiva... cada módulo migra los componentes que usa" (anexo §6.4).
2. **Los "cinco estados" del criterio de cierre se interpretaron como**: skeleton (carga), vacío, error, offline y éxito (datos) — no como las nueve filas completas de la matriz §7.1. Las filas de "mutación en curso/fallida" no aplican a Transacciones (pantalla de solo lectura + borrado con confirmación, sin formulario inline); quedan para la sesión que rediseñe el formulario de movimientos (S-05.5/S-05.6/U-05.2/U-05.3).
3. **Módulo elegido para forzar los cinco estados: Transacciones** ([src/screens/Transactions/index.tsx](../src/screens/Transactions/index.tsx)). Verificado tanto por test (`src/screens/Transactions/index.test.tsx`, 5 casos) como en dispositivo real: capturas a 360dp y 430dp de **datos** y **vacío** (con el copy canónico "Aún no tienes movimientos. Registra un ingreso, gasto o transferencia."), más una captura con `font_scale 1.3` confirmando que ni los montos ni el `EmptyState` se cortan (los combobox truncan su label con "…", comportamiento ya existente, no introducido por esta sesión). **Loading/error/offline no se capturaron en vivo** — ver riesgo en la ficha de S-02.2; cubiertos por los tests de pantalla y de cada primitivo.
4. **Ningún texto promete sincronización no implementada**: `OfflineBanner` solo informa "Sin conexión. Estás viendo la información disponible en este dispositivo." y, si se conoce, la fecha de última actualización — nunca sugiere una cola de reintentos automática (capacidad que no existe).

**Resultados de validación**: compartidos con S-02.2 (mismo commit) — `tsc` 0 errores, `lint` 0 warnings, `test:ci` verde (25 suites/107 pruebas), `expo export` sin errores, evidencia visual 360/430dp + texto ampliado en dispositivo real (`Pixel_4a`).

### U-02.3 — Configuración y categorías 🎨 · `M` (ejecutada 2026-08-11, junto a S-02.4)
- **Nodos**: `18:2559`, `18:2683`, `19:1575`.
- **Entrada**: agrupar Configuración en las seis secciones del anexo §8.8 (Espacio, Categorías, Notificaciones, Apariencia, Datos y privacidad, Sesión), mostrando Apariencia **solo si existe más de un tema completo**; en Categorías, separar ingreso y gasto por tabs o filtro, mostrar uso y estado archivado, normalizar el nombre dentro del tipo para evitar duplicados, y usar catálogo Material en vez de emojis; la moneda base pasa a valor de solo lectura con explicación mientras el cambio no esté soportado, en vez de un selector deshabilitado sin motivo; "Eliminar cuenta" deja de ser una acción destructiva sin comportamiento al final de una pantalla vacía.
- **Salida**: configuración honesta sobre lo que la app puede hacer.
- **Cierre**: ninguna sección promete una capacidad inexistente; una categoría referenciada se archiva, no se borra.
- **Se ejecuta junto a**: S-02.4.

**Decisión de alcance sobre las "seis secciones"** (no consultada antes de implementar por ser consistente con cómo el propio anexo trata el resto de módulos no construidos — p. ej. §8.9 dice explícitamente "el Figma no contiene este módulo; aplica a PR-11"): de las seis, solo **Categorías** y **Sesión** se construyeron con contenido nuevo; **Cuenta de usuario** y **Eliminar cuenta** ya existían (mapean a "Datos y privacidad"). Las otras tres quedaron fuera, cada una con una razón concreta:
- **Apariencia**: el propio criterio de entrada la condiciona a "solo si existe más de un tema completo" — la app hoy solo tiene tema oscuro, así que no se muestra. No es una omisión, es la regla tal cual está escrita.
- **Espacio**: no existe ningún `Space` en el modelo actual (lo introduce PR-04). Mostrar un selector de espacio sin datos reales sería inventar UI antes que el dominio que la sostiene — la misma regla que el plan aplica a "Familia" (§8.9) y "Amigos" (§8.10).
- **Notificaciones**: no hay ninguna capacidad de notificaciones en el proyecto (`expo-notifications` es PR-07). "Permisos y preferencias verificables" no puede construirse honestamente sin nada que verificar; un stub "próximamente" no aportaba nada que el usuario pudiera hacer, así que se omitió en vez de agregar una fila vacía.

Si esta lectura no es la que se quería, decírmelo antes de la siguiente sesión que toque Configuración — no se cambió ninguna decisión del anexo, solo se secuenció qué parte de §8.8 corresponde a qué PR, igual que ya hace el propio anexo en otras secciones.

**Acciones realizadas** (detalle de dominio en [S-02.4](SESIONES_POTENCIACION_EASY_EXPENSES.md#s-024--gestión-de-categorías--m-ejecutada-2026-08-11-junto-a-u-023), mismo commit; aquí solo la parte visual):

1. **Categorías**: nueva pantalla [CategoryManagement](../src/screens/Configuration/CategoryManagement/index.tsx) con tabs Ingreso/Gasto (mismo componente `TransactionTabs` que Movimientos, no uno nuevo), lista con ícono/color reales (ya eran Material, nunca emojis — no había nada que corregir ahí), etiquetas "Predeterminada"/"Archivada"/"En uso", y archivar/restaurar con confirmación que nombra la categoría y explica la consecuencia (anexo §7.3). Tocar una fila abre `CreateCategory` reutilizada en modo edición.
2. **Nombre duplicado**: `isDuplicateCategoryName` bloquea guardar un nombre ya usado dentro del mismo tipo (Ingreso/Gasto), normalizando espacios y mayúsculas.
3. **Moneda**: el `AppSelect` deshabilitado de "Moneda predeterminada" gana `helperText`: "Todavía no se puede cambiar; se definirá por espacio en una próxima actualización." — ya no es un selector mudo.
4. **Sesión**: nueva acción real "Cerrar sesión" dentro de Configuración (antes solo vivía en el menú superior `AppBarMenu`), con confirmación antes de ejecutar `handleLogout`.
5. **Eliminar cuenta**: ya tenía un aviso honesto desde S-02.3; no se tocó de nuevo aquí.

**Resultados de validación**: compartidos con S-02.4 (mismo commit) — `tsc` 0 errores, `lint:ci` 0 warnings, `test:ci` verde (33 suites/145 pruebas), `expo export` sin errores. **Sin capturas 360/430dp**: no se inició Metro/emulador en esta sesión (misma instrucción vigente que S-02.3); `CategoryManagement` y el `Configuration` reordenado quedan pendientes de evidencia visual.

## PR-03 · Sin sesión UI propia

Criterio de cierre añadido a S-03.2: los errores de autorización de Firestore se mapean a un mensaje entendible y **no se ocultan como estado vacío**. Un `permission-denied` no es "no tienes movimientos".

---

# Bloque 1 · Fundamentos y dominio v2

## PR-04 · Tokens, primitivas y Cuentas

### U-04.1 — Sistema de tokens semánticos · `L` (ejecutada 2026-08-15)
- **Entrada**: crear `src/shared/theme/` con `colors.ts` (los 13 tokens semánticos del anexo §5.1: `canvas`, `surface`, `surfaceElevated`, `brand`, `brandStrong`, `textPrimary`, `textSecondary`, `textMuted`, `border`, `positive`, `negative`, `warning`, `onBrand`), `spacing.ts` (escala `4, 8, 12, 16, 20, 24, 32, 40, 48`), `radius.ts` (8 para campos y botones, 10–12 para tarjetas y sheets, completo para pills y FAB) y `typography.ts` (los nueve estilos del §5.2, de `display` 32/40 ExtraBold a `caption` 12/16 Regular, todos en Sora). Establecer la regla: **ningún componente importa una escala cruda de color**, solo tokens; los tokens no conocen features. Documentar la decisión de tema: no publicar con `userInterfaceStyle: automatic` mientras solo exista paleta dark.
- **Salida**: base visual única y sustituible, que es lo que el Figma no puede aportar (0 variables, 0 estilos tipográficos locales).
- **Cierre**: cada par de tokens se valida en contraste con su tamaño y peso finales, no solo en teoría; `Typography` migrado a arrays de estilos con API semántica tipada, sin fusión por spread; al menos un módulo consume solo tokens.

**Decisión de alcance consultada explícitamente con el usuario antes de implementar**: `Typography` (el componente compartido) tiene 24 variantes (`H1`..`P4`) usadas 263 veces en 46 archivos; el anexo §5.2 solo define 9 estilos semánticos. Migrar mecánicamente las 263 referencias habría exigido, para ~9 de las 24 variantes (28px, peso Light, 10px, subrayado), elegir a mano el token más cercano por pantalla — una decisión de diseño real, no mecánica, y un cambio con riesgo visual sin recorrido pantalla por pantalla en esta sesión. Se eligió el camino **aditivo**: `Typography` se reescribe por dentro para consumir solo `shared/theme` y gana los 9 nombres semánticos como API oficial nueva; las 24 variantes legado se mantienen funcionando exactamente igual (mismo hex, mismo tamaño) para no tocar los 46 archivos existentes. Migrar cada pantalla a la API semántica queda como deuda documentada, a resolver en la sesión U- que toque esa pantalla — mismo patrón que el proyecto ya usa para "construido pero no conectado a todo consumidor todavía" (p. ej. ADR-0010, S-07.1).

**Acciones realizadas**:

1. **`src/shared/theme/`** (nuevo): `colors.ts` reexporta los 13 tokens del anexo §5.1 desde `constants/colors.ts` (los 13 valores mapean 1:1 a hexes ya existentes — ninguno se inventó) y expone `getContrastRatio` (luminancia relativa WCAG); `typography.ts` fija los 9 estilos del §5.2 con `fontWeight` igual al peso real del archivo de fuente cargado (`Sora_ExtraBold`=800 … `Sora_Regular`=400) — corrige a propósito, solo para la API nueva, el bug que el anexo señala para `Typography` ("no combinar fontFamily con un fontWeight incompatible"); `spacing.ts` fija la escala de nueve valores con claves numéricas (`spacing[16]`, no un `16` suelto) más las tres reglas semánticas explícitas del §5.3 (padding de pantalla 24/16, gap de formulario 20, gap label-control 8); `radius.ts` fija `control:8`, `surface:12` (el anexo acepta 10–12), `full:9999`.
2. **`Typography`** ([components/Typography/index.tsx](../src/components/Typography/index.tsx), [styles.tsx](../src/components/Typography/styles.tsx)): ambos archivos dejan de importar `constants/colors` — es el módulo que prueba "al menos uno consume solo tokens". `index.tsx` compone TODAS las variantes (las 24 legado y las 9 nuevas) por array de estilos (`style={[styles.x, props.styles]}`), nunca por spread — arregla la deuda real del anexo §6.4 para el componente completo, no solo para la API nueva. Las 9 variantes semánticas (`Display`, `TitleLarge`, `TitleMedium`, `TitleSmall`, `BodyLarge`, `BodyMedium`, `LabelLarge`, `LabelMedium`, `Caption`) son planas (sin agrupar por peso, a diferencia de `H5`/`H6`/`P1`-`P3`) porque el anexo no pide sub-variantes de peso para ninguno de los 9.
3. **`app.config.ts`**: `userInterfaceStyle` pasa de `"automatic"` a `"dark"` — el anexo §5.1 lo prohíbe explícitamente mientras solo exista paleta dark, y el código no tenía ningún consumidor de `Appearance`/`useColorScheme` (verificado por grep) que dependiera de `"automatic"`. Cierra el pendiente que la propia entrada de esta ficha pedía documentar.
4. **Contraste validado, no solo en teoría** ([shared/theme/colors.test.ts](../src/shared/theme/colors.test.ts)): `getContrastRatio` se corre contra los pares reales texto/fondo que la app usa (`textPrimary`/`textSecondary`/`textMuted`/`positive`/`negative`/`warning`/`brand` sobre `canvas`/`surface`/`surfaceElevated`, y `onBrand` sobre `brand`) — los 17 pares superan AA texto normal (4.5:1); el más ajustado es `textMuted` sobre `surfaceElevated` con 4.75:1 (justo el token que usan `caption`/`labelMedium`, 12–13px, nunca "texto grande" aunque el peso sea semibold). `border` sobre `canvas` se valida aparte contra el piso de 3:1 de componente no textual (WCAG 1.4.11), no el de texto.
5. **Tres consumidores reales migrados a tokens puros**, además de `Typography` — no eran parte de la entrada de la ficha, pero `docs/SESIONES_UI_EASY_EXPENSES_DEV.md` §3.2 ("Retrabajo aceptado conscientemente") ya anticipaba esto explícitamente como parte de esta sesión: `EmptyState`, `ErrorState` y `OfflineBanner` (construidos en U-02.2 antes de que existiera la capa de tokens) cambian su único import de `constants/colors` a `shared/theme/colors`, mismo hex, cero diferencia visual (`colors.textsAndIcons.dark`→`color.textMuted`, `colors.error.main`→`color.negative`, `colors.backgrounds.light`→`color.surfaceElevated`).
6. **`design-system/easy-expenses/MASTER.md` §2 actualizado**: la tabla de mapeo que la sesión de skills UI (2026-08-15, previa a esta) había dejado como "punto de partida" tenía dos entradas con el hex equivocado (`brandStrong` apuntaba a `primary.medium` en vez de `backgrounds.primary`; `textSecondary` apuntaba a `.medium` en vez de `.inputsLabel`) — corregidas contra el hex literal del anexo §5.1, que es la fuente real.
7. **API legado (`H1`..`P4`) sin ningún cambio de comportamiento**: mismo tamaño, mismo peso, mismo color por variante — solo cambia de dónde viene el hex (mismo valor) y cómo se compone el estilo (array en vez de spread, invisible para quien consume el componente).

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **104 suites / 768 pruebas** (+9 suites nuevas: `colors.test.ts`, `typography.test.ts`, `spacing.test.ts`, `radius.test.ts` en `shared/theme/`, más las pruebas semánticas añadidas a `Typography/index.test.tsx`). **Un solo test roto por el cambio de spread a array, corregido en la misma sesión**: `AppButton/index.test.tsx` leía `findLabel().props.style.color` asumiendo un objeto plano — con `Typography` componiendo por array, `props.style` pasa a ser un array y `.color` da `undefined`. Corregido con `StyleSheet.flatten(...)` en el test (mismo patrón ya usado en `Typography/index.test.tsx`), sin tocar el componente. Grep confirmó que era el único archivo de toda la suite con ese patrón (`.props.style.<propiedad>` sin `flatten`).
4. `npm run test:rules` → verde, **128/128, sin cambios** (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, 2002 módulos (+2 sobre S-07.1: `shared/theme/colors.ts` y `shared/theme/typography.ts` entran al grafo vía `Typography`; `spacing.ts`/`radius.ts` no tienen consumidor todavía, así que no aparecen).
6. **Sin evidencia visual** (anexo §12.3): esta ficha no lleva 🎨 — no se tocó ninguna pantalla, y los tres componentes recoloreados (`EmptyState`/`ErrorState`/`OfflineBanner`) son visualmente idénticos (mismo hex, confirmado por lectura del diff, no por dispositivo).

**Riesgos y pendientes**:

1. **Las 24 variantes legado de `Typography` siguen en uso en 46 archivos** — es la deuda explícitamente aceptada en la decisión de alcance de arriba. De esas 24, unas 9 (`h2`, `h5Bold`, `h5Regular`, `h6SemiBold`, `h6Light`, `p1SemiBold`, `p2Regular`, `p3Regular`, `p3UnderlineRegular`, `p3Light`, `p4Regular`) no tienen equivalente exacto en la escala de 9 del §5.2 — migrarlas exige una decisión de diseño por pantalla, no un rename mecánico. Cada sesión U- que toque una pantalla decide si migra sus usos de `Typography` a la API semántica en el mismo cambio.
2. **La regla "ningún componente importa una escala cruda de color" no está enforced por lint todavía** — quedó solo documentada (comentarios en `shared/theme/colors.ts` y `Typography/styles.tsx`). Añadir una regla `no-restricted-imports` que bloquee `constants/colors` fuera de `shared/theme/colors.ts` habría roto `lint` para los 46 archivos que hoy importan la escala cruda directamente (violaría la barra de "0 errores/0 warnings" de esta misma sesión) — candidato a una sesión futura una vez que más consumidores migren.
3. **`spacing.ts`/`radius.ts` no tienen ningún consumidor real todavía** — mismo patrón ya usado repetidas veces en el proyecto (modelo/token construido y probado, conectado cuando exista el primer caso de uso real); U-04.2 (primitivas de layout y acción) es el primer candidato natural.
4. **El nombre de la superficie de tarjetas/sheets se fijó en `radius.surface = 12`** (el anexo acepta 10 o 12 sin distinguir cuál); una pantalla concreta que necesite 10 puede seguir usándolo localmente sin violar ninguna regla — el anexo no exige token único para esto, a diferencia de color.

Siguiente sesión: **U-04.2 — Primitivas de layout y acción** (`M`, ahora desbloqueada por los tokens de esta sesión) o continuar en la otra rama disponible desde S-07.1, **S-07.2 — Ciclo de vida de las reglas** (PR-07) — ambas válidas, sin dependencia entre sí.

### U-04.2 — Primitivas de layout y acción · `M` (ejecutada 2026-08-15)
- **Entrada**: `ScreenScaffold` (safe area, fondo, scroll opcional, keyboard avoidance, padding responsivo de 24 en 390–430 px y 16 bajo 360 px), `AppTopBar` (volver, título, espacio activo, acciones accesibles), `AppButton` migrado a `Pressable` con variantes primary/secondary/text/destructive y estados loading, disabled y pressed — hoy crea un `Animated.Value` en render — y `IconButton` con área táctil de 48 dp aunque el glifo sea de 20 o 24.
- **Salida**: toda pantalla nueva parte de un contenedor y una acción correctos.
- **Cierre**: el doble tap queda bloqueado durante mutaciones con progreso visible en el CTA; ninguna animación de color usa `useNativeDriver: true`; se respeta la reducción de movimiento y las transiciones quedan entre 120 y 220 ms.

**Alcance de `AppButton`, evaluado antes de tocar código**: a diferencia de `Typography` en U-04.1 (263 usos/46 archivos, migración aditiva), `AppButton` tiene 37 usos en 20 archivos — blast radius pequeño y, sobre todo, la ficha nombra explícitamente los 4 valores finales de `variant` (`primary`/`secondary`/`text`/`destructive`), sin la ambigüedad de mapeo 24→9 que forzó la pregunta al usuario en U-04.1. Se migró completo en esta sesión: los 37 usos reales se actualizaron (`contained`→`primary`, `outlined`→`secondary`, `text-icon`→`text`; `tone="destructive"` se pliega dentro de `variant="destructive"`, ya no existe `tone` como prop separada).

**Acciones realizadas**:

1. **`AppButton`** ([components/AppButton/index.tsx](../src/components/AppButton/index.tsx)) reescrito por completo: sin `Animated`/`Animated.Value` en ningún punto (antes se creaba uno nuevo en cada render, deuda del anexo §6.4) — el estado `pressed` de `Pressable` resuelve fondo/borde/texto de forma síncrona vía una función `resolveColors(variant, pressed)`, sin animación de por medio (§5.5: "preferir el estado pressed de Pressable para botones sencillos" en vez de una transición de 120–220 ms con `Animated`). **Bug real encontrado y corregido en la reescritura, más allá del que S-06.5 ya había arreglado para `outlined`**: la versión anterior de `contained` interpolaba su fondo hacia `"transparent"` al presionar mientras el texto se quedaba fijo en el mismo tono oscuro (`colors.backgrounds.base`) — con el fondo transparente revelando el canvas (también oscuro) detrás, el texto de CUALQUIER botón `contained`/`primary` quedaba invisible durante todo el press, nunca detectado porque los tests mockean `Animated.timing`. Las tres variantes con relleno (`primary`/`secondary`/`destructive`) comparten ahora un mismo lenguaje sin ese riesgo: relleno en reposo + contorno al presionar (o al revés para `secondary`, que es el patrón que S-06.5 ya había fijado para `outlined`) — el texto nunca puede igualar su propio fondo en ningún estado. Usa `Typography.LabelLarge` (nuevo, U-04.1) en vez de `Typography.H6.SemiBold` — el propio anexo §5.2 documenta `labelLarge` como "Botones y controles", así que esto es aplicar el token ya definido a su caso de uso previsto, no una invención; **consecuencia visible en las 37 pantallas que usan `AppButton`: el texto del botón pasa de 16 a 14 px** (ver riesgo). `loading` (nuevo) deshabilita el `Pressable` igual que `disabled` y dibuja un `ActivityIndicator` junto al título — nunca lo reemplaza, así que un caller que ya cambiaba el texto a "Guardando..."/"Confirmando..." sigue viéndose igual, más el spinner.
2. **`IconButton`** (nuevo, [components/IconButton/index.tsx](../src/components/IconButton/index.tsx)): área táctil fija 48×48 dp vía `style` (nunca depende del tamaño del glifo, 20 o 24), `accessibilityLabel` **obligatorio** en el tipo (a diferencia de `AppButton`, que puede caer al título visible, un ícono solo no tiene texto del que derivar uno — anexo §5.4), `accessibilityHint` opcional, estado disabled atenúa color e ícono a `color.textMuted`.
3. **`AppTopBar`** (nuevo, [components/AppTopBar/index.tsx](../src/components/AppTopBar/index.tsx)): volver (oculto si no se pasa `onBack`, construido sobre `IconButton`), título (`Typography.TitleMedium`), `activeSpaceLabel` opcional (`Typography.Caption`) y `actions` (lista de `IconButton` con `accessibilityLabel` propio cada uno). **`activeSpaceLabel` es solo un slot de texto, sin dato real conectado todavía**: no existe ningún hook que resuelva el nombre del espacio activo hoy (`activeSpaceId` en el store de Zustand solo guarda el id; `useUserSpaces` lista espacios pero nadie cruza ambos) — construir ese resolver es explícitamente el trabajo de **U-04.4** (selector de espacio), que además necesita el bottom sheet de cambio de espacio; esta ficha solo pedía "espacio activo" como responsabilidad mínima del componente (§6.1), no el dato en vivo. Sin safe-area propia a propósito (comentario en el archivo): asume que vive dentro de `ScreenScaffold` (que sí la reserva) o como header nativo de navegación — aplicarla dos veces es el mismo error ya documentado en `navigation/bottomTab/index.tsx` para el inset inferior.
4. **`ScreenScaffold`** (nuevo, [components/ScreenScaffold/index.tsx](../src/components/ScreenScaffold/index.tsx)): `useSafeAreaInsets` reserva **solo** el inset superior (`paddingTop`) — el `SafeAreaView` raíz (`src/app/index.tsx`) ya reserva bottom/left/right para toda la app, así que repetirlos aquí los contaría dos veces, mismo criterio que el punto anterior. Padding horizontal responsivo real (`useWindowDimensions`, 24 en ≥360 px / 16 bajo 360 px, tokens de `spacing.ts`), fondo `color.canvas`, `scroll` opcional (`ScrollView` vs `View`), `KeyboardAvoidingView` con `behavior="padding"` en iOS y `undefined` en Android (se apoya en el resize nativo del sistema en vez de duplicarlo). **Primer `KeyboardAvoidingView` de todo el repo** — verificado por grep que ningún formulario existente lo usaba hasta ahora, un gap real que la ficha señalaba explícitamente.
5. **37 usos reales de `AppButton` migrados** en 20 archivos (`BillCard`, `ConfirmDialog`, `EmptyState`, `ErrorState`, y las pantallas de Auth/Configuration/Payments/Transactions) — mapeo `contained`→`primary`, `outlined`→`secondary`, `text-icon`→`text`, `tone="destructive"`→`variant="destructive"`. **Una decisión de diseño real, no puramente mecánica, en dos sitios**: (a) `BillCard`, botón "Deshacer pago" — antes `outlined` con `tone="destructive"` (contorno rojo, la misma jerarquía visual que "Marcar pagado"), ahora `variant="destructive"` (relleno rojo, más prominente) porque el modelo de 4 variantes del anexo no deja un "destructive de baja jerarquía" — deshacer un pago ya hecho es una acción con consecuencia real, así que más prominencia es defendible, pero es un cambio visible documentado aquí, no neutro; (b) `Transactions/index.tsx` (v1), modal de confirmar eliminación — "Eliminar" pasa de `contained` (color de marca) a `destructive`, una corrección real de una inconsistencia visual preexistente (un botón para borrar coloreado como una acción positiva), no pedida explícitamente por ninguna ficha pero directamente dentro del alcance de esta migración.
6. **`loading` conectado a las 7 llamadas reales que ya aproximaban "mutación en curso" a mano** (antes `disabled={isPending/isSaving/isMutating}` sin ningún indicador visual, ahora además `loading={...}` con spinner): `BillCard` (Marcar pagado/Deshacer pago), `ConfirmDialog` (Confirmar), `CreateTransactionV2` y `CreateBillV2` (guardar), `TransactionDetailV2` (Confirmar/Anular). Cierra literalmente el cierre de la ficha ("doble tap bloqueado... progreso visible en el CTA") en los puntos reales de la app donde ya importaba, no solo en la primitiva de forma teórica.
7. **Pruebas migradas** en `BillCard`/`ConfirmDialog` (aserciones sobre `tone` → `variant`, sobre `disabled` → `loading` donde correspondía) — ambas ya cubrían estos flujos desde S-06.5/U-06.3, solo se actualizaron para la nueva API, sin perder cobertura real.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores** (la unión `AppButtonVariant` tipada detectó los 37 usos con el string viejo, ninguno se coló).
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **107 suites / 790 pruebas** (+3 suites nuevas: `AppButton` reescrito 11 pruebas, `IconButton` 5, `AppTopBar` 6, `ScreenScaffold` 5; `BillCard`/`ConfirmDialog` actualizados sin perder aserciones).
4. `npm run test:rules` → verde, **128/128, sin cambios**.
5. `npx expo export --platform android` → bundle **sin errores**, 2003 módulos (+1 sobre U-04.1: `shared/theme/radius.ts` entra al grafo por primera vez vía `AppButton`; `spacing.ts` sigue sin consumidor alcanzable — `ScreenScaffold`/`AppTopBar` existen pero ninguna pantalla los importa todavía, mismo patrón "construido, no conectado" que U-04.1 dejó para `spacing`/`radius`).
6. **Evidencia visual capturada en una segunda pasada de la misma sesión, a pedido explícito del usuario** (mismo patrón que U-05.1): se preguntó si validar en vivo ahora o diferirlo, y se eligió validar ya. Metro (`--dev-client`) + Firebase Emulator Suite + AVD `Pixel_4a` levantados de cero; usuario de prueba nuevo (`u042.visual@easyexpenses.test`) sembrado por Admin SDK (script temporal, no commiteado) con espacio personal, cuenta "Nequi", categoría "Vivienda" y dos `BillOccurrence` (una `scheduled`, una `paid`) para poder ver los 4 variantes reales en pantalla. **Confirmado en dispositivo, sin regresiones**: Landing (`primary`+`secondary`), Login (`primary`+2×`secondary`), Plan/`BillsListV2` ("Marcar pagado" `secondary`, "Deshacer pago" `destructive` — la promoción a relleno rojo se ve intencional, no estridente), `ConfirmDialog` (`secondary`+`destructive` lado a lado, incluido el estado `pressed` real de `destructive` capturado en una captura intermedia — contorno rojo + texto rojo sobre fondo transparente, exactamente el comportamiento que las pruebas ya afirmaban), Configuration (`text` con ícono, "Eliminar cuenta" en rojo y "Cerrar sesión" en blanco, ambos con área táctil recortada al contenido en vez de estirada). **Hallazgo real, no de esta sesión**: al tocar "Deshacer pago" de verdad, el backend devolvió el error honesto "No se pudo deshacer el pago" porque el `BillOccurrence` sembrado con `status: "paid"` no tenía una `FinanceTransaction` vinculada real (atajo del script de siembra, no replicó el flujo atómico completo de `payBillOccurrence`) — comportamiento correcto del servidor rechazando una operación sobre datos incompletos, no un bug de `AppButton` ni de esta sesión. Limpieza al cerrar: procesos de Metro/Firestore/Auth/AVD detenidos por PID real (`Stop-Process`, no `TaskStop` — mismo gotcha ya documentado en U-05.1), `.env` revertido a producción (diff vacío verificado), script de siembra borrado, `git status` limpio.

**Riesgos y pendientes**:

1. **`AppTopBar`/`ScreenScaffold` sin ningún consumidor todavía**: ninguna pantalla existente los usa (retrofit fuera de alcance — "toda pantalla NUEVA parte de...", no "toda pantalla existente se reescribe"). `activeSpaceLabel` de `AppTopBar` es un slot sin dato real hasta U-04.4. Sin evidencia visual propia por esto mismo (no hay dónde verlos renderizados todavía).
2. **Ningún formulario existente usa `KeyboardAvoidingView` todavía** (el nuevo, dentro de `ScreenScaffold`, no está conectado a ningún formulario real) — los formularios ya construidos (`CreateTransactionV2`, `CreateBillV2`, etc.) siguen sin esa protección hasta que una sesión los envuelva en `ScreenScaffold`, fuera del alcance declarado aquí.

Siguiente sesión: **U-04.3 — Primitivas de campo y bottom sheet** (`L`, bloquea `U-04.5`/`U-05.3`/`U-06.2`/`U-08.1` según el mapa de dependencias del §3.1) o continuar en la otra rama disponible desde S-07.1, **S-07.2 — Ciclo de vida de las reglas** (PR-07) — ambas válidas, sin dependencia entre sí.

### U-04.3 — Primitivas de campo y bottom sheet · `L` (ejecutada 2026-08-15)
- **Entrada**: `BottomSheet` (safe area y manejo de foco), `TextField` (label, ayuda, error, disabled, prefijos/sufijos, teclado correcto; hoy el color de texto equivale al muted y el icono de password no tiene label), `AmountField` (edición en unidad canónica con formato visual y moneda derivada, alineado con el `Money` de S-04.1), `SelectField` en bottom sheet temático con búsqueda cuando haya más de doce opciones — reemplaza el `AppSelect` con modal blanco dentro del tema dark y el `AppComboBox` posicionado por coordenadas manuales — y `DateTimeField` con locale del espacio en vez del `es-ES` fijo, variante fecha-hora, timezone visible cuando sea relevante, y estados de error y helper.
- **Salida**: los formularios de PR-05 en adelante se construyen sin reinventar campos.
- **Cierre**: cada primitiva cubre los ocho estados del anexo §6.3 (default, pressed, focused, disabled, loading, error, selected, read-only) con nombres de variante semánticos (`state=selected`, `tone=negative`), nunca `Property 1=yes`.

**Alcance evaluado antes de tocar código**: las cinco primitivas (`BottomSheet`, `TextField`, `AmountField`, `SelectField`, `DateTimeField`) son componentes **nuevos**, con nombres distintos a los actuales (`AppTextInput`, `AppSelect`, `AppComboBox`, `AppDateField`) — mismo patrón "construido, no conectado" que `ScreenScaffold`/`AppTopBar` dejaron en U-04.2, no una migración en sitio como la de `AppButton`. Ningún consumidor real de `AppTextInput`/`AppSelect`/`AppComboBox`/`AppDateField` se tocó: esos archivos y sus 20+ usos en pantallas existentes siguen vivos hasta que la sesión que migra cada pantalla (`U-04.5`, `U-05.3`, `U-06.2`, `U-08.1`, según el mapa de dependencias del §3.1) los reemplace — evita la reescritura masiva que el anexo §6.4 prohíbe explícitamente ("no realizar una reescritura masiva de todos estos archivos en un solo PR").

**Acciones realizadas**:

1. **`shared/theme/fieldTone.ts`** (nuevo): `resolveFieldTone({ error, focused, disabled })` centraliza los colores de borde/label/texto/helper/ícono compartidos por las tres primitivas con chrome propio (`TextField`, `SelectField`, `DateTimeField`) — mismo lenguaje visual en las tres en vez de que cada una resuelva sus estados por separado. `disabled` atenúa todo a `textMuted` incluso con `error`/`focused` en `true` (un campo deshabilitado no debe leerse como "en error"); `error` tiene prioridad sobre `focused`; `text` nunca cae a `textMuted` salvo `disabled` — corrige de raíz la deuda del anexo §6.4 en `AppTextInput` ("color de texto equivale al muted", indistinguible del placeholder).
2. **`BottomSheet`** (nuevo, [components/BottomSheet/index.tsx](../src/components/BottomSheet/index.tsx)): `Modal` transparente con panel propio (`color.surfaceElevated`, `radius.surface` en las esquinas superiores), backdrop presionable, `paddingBottom` = inset inferior real de `useSafeAreaInsets()` (anexo §9.2, no un valor fijo), animación de 200 ms (`transform`/`opacity`, `useNativeDriver: true`, dentro del rango 120–220 ms de §5.5) que se salta por completo cuando `AccessibilityInfo.isReduceMotionEnabled()` es `true`, y foco inicial en el título vía `AccessibilityInfo.setAccessibilityFocus` al abrir. `onRequestClose` cubre el botón atrás de Android. Reemplaza el patrón de modal blanco fijo (`AppSelect`) y de posicionamiento manual por `measure()` (`AppComboBox`) por un único primitivo anclado por layout.
3. **`TextField`** (nuevo, [components/TextField/index.tsx](../src/components/TextField/index.tsx)): label, helper/error, prefijo/sufijo, `disabled`/`readOnly`/`loading` como estados visualmente distintos (`readOnly` no atenúa el texto — un dato real de solo lectura debe seguir siendo legible, a diferencia de `disabled`), teclado correcto por `type` (`text`/`email`/`password`/`number`/`decimal`). Ícono de mostrar/ocultar contraseña con `accessibilityLabel` propio ("Mostrar contraseña"/"Ocultar contraseña") y `hitSlop` de 14 dp por lado para alcanzar el área táctil mínima de 48×48 dp del anexo §5.4 sin agrandar el glifo visual (20 px) — arregla las dos deudas concretas que el anexo §6.4 señalaba en `AppTextInput`.
4. **`AmountField`** (nuevo, [components/AmountField/index.tsx](../src/components/AmountField/index.tsx)): compone `TextField` en vez de reimplementar chrome propio; usa `formatMoney`/`parseMoneyInput` de `domain/money` (ADR-0003) para el round-trip visual↔canónico en vez de reimplementar el parseo de moneda en la capa de UI — `onChangeAmount` siempre entrega el entero canónico o `null` (nunca la cadena formateada, anexo §7.2), la moneda se muestra como sufijo derivado (no editable) y el teclado es `decimal-pad`.
5. **`SelectField`** (nuevo, [components/SelectField/index.tsx](../src/components/SelectField/index.tsx)): trigger con el mismo chrome de `TextField`/`fieldTone`, abre un `BottomSheet` con `FlatList` de opciones (check + `accessibilityState.selected` en la opción activa). Con más de doce opciones (`SEARCH_THRESHOLD`, anexo §6.4) aparece un buscador que normaliza tildes (`normalize("NFD")` + rango Unicode de marcas diacríticas) y muestra `No se encontraron resultados para "{query}".` cuando el filtro no coincide con nada. Reemplaza el modal blanco sin búsqueda de `AppSelect` y el posicionamiento manual por coordenadas de `AppComboBox`.
6. **`DateTimeField`** (nuevo, [components/DateTimeField/index.tsx](../src/components/DateTimeField/index.tsx)): `locale` explícito (default `es-CO`) en vez del `es-ES` fijo de `AppDateField`; variante `datetime` nueva. **Decisión real tomada en esta sesión**: `mode="datetime"` de `@react-native-community/datetimepicker` solo existe en iOS (confirmado en su README — "`datetime` (iOS only)"); en vez de bifurcar por `Platform.OS` (no verificable en este entorno de desarrollo Windows, sin simulador iOS), `variant="datetime"` usa siempre el mismo flujo de dos pasos (paso `date` → paso `time`, combinados en un solo `onChange`) en ambas plataformas — un solo camino que implementar, probar y validar, sin una rama iOS que este entorno no puede ejercitar. Con `timezone` (IANA) y `variant="datetime"`, se muestra la abreviatura del huso junto al valor (`Intl.DateTimeFormat(..., { timeZoneName: "short" })`); una fecha sin hora no la muestra (un huso no le cambia el valor a una fecha civil sin instante).
7. **Pendiente real, no resuelto en esta sesión**: `Space` ([src/models/Space.ts](../src/models/Space.ts)) declara `baseCurrency`/`timezone` pero **no** un `locale` propio — la ficha pide "locale del espacio", pero ese campo no existe en el modelo de dominio hoy (añadirlo es trabajo de dominio, fuera del alcance de una sesión de primitivas de UI). `DateTimeField.locale` queda como prop explícita con default `es-CO` (mismo default que `domain/money/format.ts`) para que el caller lo inyecte en cuanto el dominio lo declare, en vez de quedar fijo como estaba `AppDateField`.
8. **Cobertura de los ocho estados del anexo §6.3**, documentada explícitamente por primitiva en vez de forzar los ocho donde no aplican (mismo criterio que `AppButton` en U-04.2): `TextField`/`AmountField` — `pressed` no aplica (no son en sí un `Pressable`; el único elemento presionable interno, el ícono de contraseña, ya tiene su propio `pressed`) y `selected` no aplica (texto libre, no hay opciones); `SelectField`/`DateTimeField` — los ocho aplican, con `focused` mapeado a "el sheet/picker está abierto" (no hay foco de teclado real en un trigger no editable) y `selected` presente solo en `SelectField` (la fila de la opción activa; `DateTimeField` no tiene opciones discretas). Los ochos estados están cubiertos con nombres semánticos (`error`, `disabled`, `readOnly`, `loading`) en las cinco primitivas, nunca `Property 1=yes`.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **113 suites / 841 pruebas** (+6 suites nuevas: `fieldTone` 5, `BottomSheet` 7, `TextField` 11, `AmountField` 8, `SelectField` 10, `DateTimeField` 12; sin tocar ninguna prueba existente).
4. `npm run test:rules` → verde, **128/128, sin cambios**.
5. `npx expo export --platform android` → bundle **sin errores**, sigue en 2003 módulos — mismo número que U-04.2, porque ninguna pantalla real importa todavía las cinco primitivas nuevas (patrón "construido, no conectado" idéntico al que `ScreenScaffold`/`AppTopBar` dejaron documentado en esa sesión).

**Riesgos y pendientes**:

1. **Las cinco primitivas no tienen ningún consumidor real todavía** — mismo patrón que U-04.2 dejó para `ScreenScaffold`/`AppTopBar`: ninguna pantalla existente las importa (retrofit fuera de alcance). `AppTextInput`/`AppSelect`/`AppComboBox`/`AppDateField` y sus usos reales siguen intactos hasta que `U-04.5`/`U-05.3`/`U-06.2`/`U-08.1` migren cada pantalla. Sin evidencia visual propia por esto mismo (no hay dónde verlas renderizadas todavía) — mismo motivo documentado en U-04.2 para `ScreenScaffold`/`AppTopBar`.
2. **`Space.locale` no existe en el dominio** (punto 7 de arriba): `DateTimeField` queda listo para recibirlo vía prop, pero ninguna pantalla puede pasar hoy un locale real por espacio — solo el default `es-CO`. Añadir el campo al modelo `Space` es trabajo de una sesión de dominio, no de esta.
3. **La variante `datetime` de `DateTimeField` no se validó en un dispositivo/simulador iOS real** (no disponible en este entorno Windows) — la lógica de dos pasos evita depender del `mode="datetime"` nativo de iOS precisamente por esto, pero la validación en Android (dos diálogos nativos en secuencia) tampoco se hizo en emulador en esta sesión, solo con pruebas unitarias sobre el componente.

Siguiente sesión: **U-04.4 — Selector de espacio** (`M`) — `S-04.3` (Space personal y membresías) ya está ejecutada desde 2026-08-12, así que la coejecución que su ficha sugería ya no aplica; U-04.4 puede ejecutarse de forma independiente.

### U-04.4 — Selector de espacio · `M` (ejecutada 2026-08-15)
- **Entrada**: encabezado con nombre del espacio y chevron que abre un bottom sheet con los espacios disponibles y su tipo (personal, hogar, grupo); cambiar de espacio limpia los filtros dependientes y recarga datos; en espacios con rol `viewer` se muestra "Solo lectura" y se ocultan las acciones de escritura; durante loading o transición **no** se mezcla información de dos espacios.
- **Salida**: la app queda preparada para multiespacio desde PR-04, aunque solo exista el personal.
- **Cierre**: al cambiar de espacio no aparece ni un dato del anterior en ningún momento intermedio.
- **Se ejecuta junto a**: S-04.3 — ya cerrada desde 2026-08-12, sin efecto en esta sesión.

**Acciones realizadas**:

1. **`useActiveSpace`** (nuevo, [features/spaces/hooks/useActiveSpace.ts](../src/features/spaces/hooks/useActiveSpace.ts)): cruza `activeSpaceId` (Zustand, S-04.3) contra `useUserSpaces()` (React Query) — el cruce que U-04.2 había dejado pendiente explícitamente para resolver el slot `activeSpaceLabel` de `AppTopBar`. `isLoading` es `true` mientras `useUserSpaces()` sigue cargando O mientras `activeSpaceId` no aparece todavía entre los espacios resueltos (cubre tanto la carga inicial como el hueco entre iniciar sesión y que `AuthProvider` fije `activeSpaceId`) — así un consumidor nunca ve un `activeSpace` a medias. Exportado desde el barrel `features/spaces/index.ts`.
2. **`SpaceSwitcher`** (nuevo, [features/spaces/ui/SpaceSwitcher/index.tsx](../src/features/spaces/ui/SpaceSwitcher/index.tsx)) — **primer componente real bajo `features/*/ui/`**, la carpeta que el anexo §10 prevé para UI específica de feature (a diferencia de `src/components/`, capa `shared` genérica de U-04.2/U-04.3): trigger con nombre del espacio + chevron (`expand-more`, 16px) que abre un `BottomSheet` (U-04.3) listando `spaces` con su tipo (`Personal`/`Hogar`/`Grupo`) y check en el activo. "No mezclar información de dos espacios durante loading o transición" se resuelve por construcción, no con un estado async nuevo: `displayReady = !isLoading && activeSpace !== null` — mientras eso sea falso el trigger muestra "Cargando espacio…" y queda deshabilitado (no se puede ni abrir el sheet a medio resolver). Rol `viewer` muestra una insignia "Solo lectura" junto al nombre en el trigger y junto al tipo en cada fila del sheet — "ocultar acciones de escritura" queda fuera de esta ficha porque no hay ninguna pantalla real con esas acciones consumiendo el espacio activo todavía (ver pendiente 1). `onSwitch?` opcional: la ficha pide "cambiar de espacio limpia filtros dependientes y recarga datos" — limpiar filtros es responsabilidad de cada pantalla con filtros propios, así que el componente solo avisa que el espacio cambió; recargar datos ya lo resuelve por construcción el patrón `["space", spaceId, ...]` de query keys que S-04.4/S-05.x ya establecieron (cambiar `activeSpaceId` cambia la key, React Query nunca mezcla caché de dos keys distintas).
3. **`AppTopBar`** ([components/AppTopBar/index.tsx](../src/components/AppTopBar/index.tsx)): `activeSpaceLabel?: string` (texto plano sin interacción) → `activeSpaceSlot?: React.ReactNode` (un elemento ya completo, típicamente `<SpaceSwitcher />`). Cambio seguro sin consumidores reales que migrar (verificado por grep: solo el propio archivo de test lo usaba, igual que dejó documentado U-04.2). `AppTopBar` sigue sin importar `features/spaces` — mantiene la capa `shared` desacoplada de features (anexo §10); es la pantalla que arme el header quien compone `activeSpaceSlot={<SpaceSwitcher />}`.
4. **Bug real encontrado y corregido en la construcción, no en revisión manual**: el label de tipo+rol de cada fila del sheet (`SpaceSwitcher`) se escribió primero como dos expresiones JSX hermanas (`{SPACE_TYPE_LABEL[...]}{condición ? " · Solo lectura" : ""}`), que React compone como un array de children en vez de una sola cadena — invisible a simple vista pero rompía cualquier aserción por igualdad de string exacta. Corregido a un único template literal; el propio test que lo detectó (comparando `t.props.children === "Hogar"`) quedó como regresión permanente.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **115 suites / 852 pruebas** (+2 suites nuevas: `useActiveSpace` 5, `SpaceSwitcher` 6; `AppTopBar` actualizado sin perder cobertura). Un fallo transitorio de caché de Jest en Windows (`EPERM` al renombrar un archivo de caché de transformación) apareció en la primera corrida y desapareció en la segunda sin tocar código — no relacionado con esta sesión.
4. `npm run test:rules` → verde, **128/128, sin cambios** (ninguna regla de Firestore tocada esta sesión).
5. `npx expo export --platform android` → bundle **sin errores**, 2004 módulos (+1 sobre U-04.3): `useActiveSpace.ts` entra al grafo por primera vez porque `features/spaces/index.ts` ya es alcanzable desde 5 pantallas reales (`CreateTransactionV2`, `CreateBillV2`, `BillsListV2`, `Configuration`, `CreateAccount`) — exportarlo desde ese barrel basta para que el bundler lo cuente, aunque nadie invoque el hook todavía. `SpaceSwitcher` (con `BottomSheet`/`FlatList`) **no** entra al grafo — nada lo importa fuera de su propio test, mismo patrón "construido, no conectado".

**Riesgos y pendientes**:

1. **`SpaceSwitcher` sin ningún consumidor real todavía**: ninguna pantalla compone `<AppTopBar activeSpaceSlot={<SpaceSwitcher />} />` (mismo patrón que `AppTopBar`/`ScreenScaffold` en U-04.2 y las cinco primitivas de U-04.3 — retrofit fuera de alcance). Consecuencia directa: "ocultar acciones de escritura" para rol `viewer` (parte del cierre de la ficha) no se implementó en ningún lugar real — no hay ninguna acción de escritura hoy que dependa del espacio activo para decidir si se muestra. Sin evidencia visual propia por el mismo motivo (no hay dónde renderizarlo todavía).
2. **Hoy todo usuario tiene exactamente un espacio personal** (S-04.3, ADR-0005) — el switcher funciona con N espacios (probado con 2 en los tests), pero no hay forma real de que un usuario llegue a tener más de uno hasta PR-11 (miembros/invitaciones). "Preparado para multiespacio, aunque solo exista el personal" (salida de la ficha) queda cumplido: el código no asume un único espacio en ningún punto.
3. **`SpaceSwitcher.onSwitch` es un callback sin ningún consumidor que lo use para limpiar filtros** — el contrato existe (probado: se llama con el `spaceId` nuevo, no con el mismo si se re-selecciona el activo) pero ninguna pantalla con filtros propios (Movimientos, Reportes) lo conecta todavía; corresponde a la sesión que construya esa pantalla sobre `ScreenScaffold`/`AppTopBar` reales.

Siguiente sesión: **U-04.5 — UI de Cuentas** 🎨 (`L`) — cierra el bloque de PR-04, primer módulo completo construido sobre tokens y primitivas.

### U-04.5 — UI de Cuentas 🎨 · `L` (ejecutada 2026-08-16)
- **Entrada**: el Figma **no contiene este módulo**, así que manda el anexo §8.3. Lista con total del espacio, cuentas agrupadas por tipo o en orden del usuario, nombre/tipo/saldo/moneda e indicador de si entra en el total, CTA "Agregar cuenta" y archivadas fuera de la lista principal accesibles por filtro; formulario con nombre, tipo (efectivo, corriente, ahorro, billetera), saldo inicial, color e icono opcionales e incluir en total; detalle con saldo y periodo, acciones "Registrar movimiento" y "Transferir", historial filtrado, y editar/archivar en menú secundario; pantalla de transferencia con monto, origen, destino, fecha y hora, y nota. `AccountCard` según el contrato del §6.2.
- **Salida**: primer módulo completo construido sobre tokens y primitivas.
- **Cierre**: origen y destino no pueden coincidir; transferir no cambia el patrimonio total; las cuentas archivadas siguen visibles en históricos pero no en selecciones nuevas; no se ofrecen tarjetas de crédito.
- **Se ejecuta junto a**: S-04.4 y S-04.5 — ambas ya estaban ejecutadas (2026-08-12/13) antes de que esta ficha corriera, así que la coejecución no aplicó; mismo patrón que U-04.4 con S-04.3.

**Acciones realizadas**:

1. **Redisño en el mismo lugar de las dos pantallas legadas** (no V1/V2 con Gate: investigado explícitamente — el mecanismo de cutover de PR-05/PR-06 es un artefacto de migración de datos legados, y `Account` nunca tuvo forma v1 que migrar, ADR-0004): [screens/Configuration/Accounts/index.tsx](../src/screens/Configuration/Accounts/index.tsx) (lista) y [screens/Configuration/Accounts/CreateAccount/index.tsx](../src/screens/Configuration/Accounts/CreateAccount/index.tsx) (formulario), ambas migradas a `ScreenScaffold`/`AppTopBar` (primer consumidor real de ambos, que U-04.2 dejó "construido, no conectado") y a los campos de U-04.3 (`TextField`/`AmountField`/`SelectField`). Reordenamiento manual por flechas arriba/abajo (pantalla legada) se retira: el anexo ofrece "agrupar por tipo" como alternativa a "orden definido por el usuario" y el contrato de `AccountCard` (§6.2) solo define una acción por tarjeta — decisión confirmada con el usuario antes de implementar. `sortOrder` se conserva en el modelo (sigue ordenando dentro de cada grupo y alimentando `sortOrder: accounts.length` al crear), solo se retira el control de UI.
2. **Dos pantallas nuevas**: [screens/Configuration/Accounts/AccountDetail/index.tsx](../src/screens/Configuration/Accounts/AccountDetail/index.tsx) (saldo real vía `calculateAccountBalance`, "Registrar movimiento"/"Transferir", historial filtrado por periodo con los presets ya existentes de S-05.6, menú secundario en `BottomSheet` con Editar/Archivar protegiendo "Sin asignar" igual que la pantalla legada) y [screens/Configuration/Accounts/Transfer/index.tsx](../src/screens/Configuration/Accounts/Transfer/index.tsx) (monto/origen/destino/fecha-hora/nota; un único `createTransaction({type: "transfer"})` es quien garantiza que el patrimonio total no cambia, no dos movimientos separados). Registradas en [navigation/index.tsx](../src/navigation/index.tsx) como `AccountDetail`/`AccountTransfer`, `headerShown: false` en las cuatro rutas de Cuentas (cada pantalla arma su propio `AppTopBar`).
3. **Dos primitivas nuevas**: [components/AccountCard](../src/components/AccountCard/index.tsx) (contrato §6.2; primer consumidor real de `getContrastRatio`, que U-04.1 dejó sin uso — el color de cuenta es libre, incluido uno casi blanco, así que el tinte del ícono se elige por contraste real contra el fondo, no fijo en blanco como la fila legada) y [components/FilterChip](../src/components/FilterChip/index.tsx) (§6.1, ausente hasta ahora; usado para "Archivadas" en la lista y para los presets de periodo en el detalle).
4. **`StatusBadge` generalizado de forma aditiva**: [components/StatusBadge/index.tsx](../src/components/StatusBadge/index.tsx) ganó una segunda forma `{label, tone, icon?}` junto a la original `{status}` — `BillCard` (único caller anterior) no cambia. Usado por `AccountCard` para "Archivada".
5. **`features/accounts/accountPresentation.ts`** (nuevo): `ACCOUNT_TYPE_LABELS`/`ACCOUNT_TYPE_OPTIONS`/`groupAccountsByType`, reexportado desde el barrel `features/accounts`.
6. **Brecha de modelo documentada, no corregida**: el anexo §8.3 pide "color e icono opcionales" en el formulario, pero `Account` (S-04.4) nunca declaró un campo `icon` — solo `color`. Extender modelo/converter/repositorio es un cambio de dominio (PR-04 ya cerrado en S-04.6), no de esta sesión de UI; el ícono de cada cuenta sigue derivándose del tipo (`AccountCard`/`ACCOUNT_TYPE_ICONS`), igual que la pantalla legada.
7. **"Registrar movimiento" navega a `CreateTransactionV2` sin preseleccionar la cuenta**: esa ruta no acepta ningún parámetro de cuenta hoy (verificado) y añadirlo es un cambio en el módulo de Transacciones (PR-05), fuera de esta sesión de Cuentas — el usuario elige la cuenta correcta dentro del formulario, que sigue siendo funcional.
8. **El historial de `AccountDetail` usa una fila local mínima, no el `TransactionListItem` financiero del anexo §6.2** — esa primitiva reutilizable (segmentos, chips, agrupado por fecha) es alcance explícito de **U-05.2 — Lista de Movimientos**, todavía no ejecutada.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **120 suites / 879 pruebas** (incluye las nuevas: `AccountCard`, `FilterChip`, `accountPresentation`, `Accounts` (lista, reescrita), `CreateAccount` (reescrita), `AccountDetail`, `Transfer`, más los dos casos nuevos de `StatusBadge` para la forma `{label, tone}`).
4. `npm run test:rules` → verde, **128/128**, sin cambios (esta sesión no toca `firestore.rules`; `spaces/{spaceId}/accounts` y `/transactions` ya tenían reglas propias desde S-04.6/S-05.8a).
5. `npx expo export --platform android` → bundle **sin errores**, 2021 módulos (+31 sobre los 1990 de S-06.5: `AccountCard`/`FilterChip` nuevos y, sobre todo, primer alcance real de `ScreenScaffold`/`AppTopBar`/`SpaceSwitcher`/`TextField`/`AmountField`/`SelectField`/`DateTimeField`/`ConfirmDialog` desde una pantalla real — "construido, no conectado" pasa a conectado en este PR).
6. **Evidencia visual en dispositivo, a pedido explícito del usuario ("prueba al finalizar", dicho al abrir la sesión)** (anexo §12.3): Metro (`--dev-client`) + Firebase Emulator Suite (Auth+Firestore, con el JDK 21 embebido de Android Studio — el `java` del PATH del sistema es 1.8 y `firebase-tools` ya no lo soporta) sobre el AVD `Pixel_4a`; `.env` apuntado al emulador y sembrado un usuario+espacio+3 cuentas+3 transacciones v2 de prueba por Admin SDK (script temporal, no commiteado, mismo patrón que S-06.3+). Confirmado en vivo: lista agrupada por tipo con saldos reales (`calculateSpaceBalance`/`calculateAccountBalance` sobre datos de Firestore reales, no mocks), total del espacio excluyendo la cuenta con `includeInTotal: false`; filtro "Archivadas" con contador y estado vacío; `AccountDetail` con saldo, historial con signos/colores correctos para ingreso/gasto/transferencia, filtro de periodo con estado vacío ("Sin movimientos en este periodo"), menú secundario (`BottomSheet`) y `ConfirmDialog` de archivar; `Transfer` con origen precargado desde el detalle y destino excluyendo la cuenta de origen; `CreateAccount` completo. Layout verificado a ~390dp (ancho nativo del AVD) y ~360dp (`adb shell wm size`, breakpoint compacto de `ScreenScaffold`): sin overflow ni truncado roto en ninguno de los dos. Texto ampliado (`font_scale=1.3`): nombres de cuenta truncan con elipsis (`numberOfLines=1`) en vez de romper el layout; capturado también el estado `Skeleton` de carga. **No capturado en vivo**: un estado de error real (requeriría forzar una falla de red/permiso deliberada); cubierto en su lugar por las pruebas unitarias de `ErrorState` en `Accounts`/`AccountDetail`. Cierre de la corrida: `font_scale` revertido a 1.0, `.env` restaurado a producción (diff verificado contra el respaldo), script temporal de siembra borrado, procesos huérfanos de Metro/Firestore/Auth Emulator liberados manualmente (`netstat -ano` + `Stop-Process` — `TaskStop` no basta en Windows, mismo hallazgo ya documentado en S-06.5/U-05.1), emulador Android detenido, `git status` limpio.

**Riesgos y pendientes**:

1. **`Account` sin campo `icon`**: el formulario no ofrece selector de ícono (anexo §8.3) porque el modelo no lo declara. Si se quiere un ícono libre por cuenta (no derivado del tipo), es un cambio de modelo/converter/repositorio — candidato a una sesión de dominio, no de UI.
2. **"Registrar movimiento" no preselecciona la cuenta de origen/destino** al navegar desde `AccountDetail` — requiere un parámetro opcional nuevo en `CreateTransactionV2` (`RootStackParamList`) que esta sesión no agregó por mantenerse dentro del alcance de Cuentas. Candidato natural para cuando una sesión de U-05.x vuelva a tocar esa pantalla.
3. **Historial de `AccountDetail` es una fila mínima local, no `TransactionListItem`** (§6.2) — se reemplazará cuando **U-05.2** construya esa primitiva para la lista de Movimientos; hasta entonces ambas vistas de historial (esta y la futura) coexistirán con presentaciones distintas.
4. **Acceso a Cuentas sigue siendo solo vía Configuración** (mismo riesgo #4 que dejó abierto U-04.4) — "tarjeta de saldo en Inicio" y "menú del espacio" como puntos de entrada dependen de U-09.1 (rediseño de Inicio), todavía no ejecutada.
5. **Gotcha de pruebas documentado para sesiones futuras**: cualquier pantalla que combine `Skeleton` (loading) con un `BottomSheet`/`SelectField`/`DateTimeField` (que animan con `Animated.timing`) en el mismo archivo de prueba necesita mockear **también** `Animated.loop`, no solo `Animated.timing` — de lo contrario el `.start()` síncrono del mock reinicia la secuencia de opacidad de `Skeleton` de forma síncrona e infinita en cuanto se monta el estado de carga (`RangeError: Maximum call stack size exceeded`, ya documentado en `Skeleton/index.test.tsx` y `Transactions/index.test.tsx`, pero no en `SpaceSwitcher/index.test.tsx` porque esa pantalla no monta `Skeleton`). Aplicado en `AccountDetail/index.test.tsx`.

Siguiente sesión: **U-04.5 cierra el bloque 1 (PR-04) del track UI.** Dos ramas válidas sin dependencia entre sí: **U-05.2 — Lista de Movimientos** (`L`, se ejecuta junto a S-05.6) o **S-07.2 — Ciclo de vida de las reglas** (PR-07).

## PR-05 · Movimientos

### U-05.1 — Reestructura de navegación · `M` (ejecutada 2026-08-14)
- **Entrada**: adoptar los cuatro tabs del anexo §4.1 — Inicio (`home`), Movimientos (`transactions`), Plan (`planning`) y Reportes (`reports`); renombrar el tab de Transacciones a Movimientos; mover Configuración fuera de la barra inferior al menú de perfil/espacio; registrar las rutas secundarias del §4.2 (lista y detalle de cuentas, crear/editar cuenta, transferir, crear/editar y detalle de movimiento, filtros como bottom sheet). **No** se añade una quinta tab para Cuentas: se abren desde el saldo de Inicio, el selector del formulario y el menú del espacio.
- **Salida**: arquitectura de información capaz de recibir obligaciones, presupuestos y metas sin saturar la barra.
- **Cierre**: ninguna ruta queda huérfana ni duplicada; la decisión de fuente única de verdad de navegación (Expo Router vs React Navigation) queda documentada en la ADR de S-00.5.

**Acciones realizadas**:

1. **`BottomTabParamList`** ([navigation/bottomTab/index.tsx](../src/navigation/bottomTab/index.tsx)): las cuatro tabs pasan a `Inicio`, `Movimientos`, `Plan`, `Reportes` — a diferencia del criterio que U-06.1 dejó por escrito para "Pagos"→"Obligaciones" (mantener la route key legada para no tocar la autonavegación de v1), aquí sí se renombra la key interna, no solo la etiqueta: esta ficha es explícitamente la reestructura de navegación, y no había ningún test que fijara esas keys por string (verificado por grep antes de tocar nada), así que el riesgo de renombrar es solo el de las tres autonavegaciones descritas abajo, no deuda oculta. La tab "Plan" ya no lleva `tabBarLabel: "Obligaciones"` — con la key en `"Plan"`, la etiqueta por defecto (igual al nombre de ruta) ya es la correcta, mismo patrón que `Inicio`/`Reportes`. Contenido de ambas tabs sin cambios (`TransactionsGate`/`PaymentsGate`); "Plan" sigue mostrando solo Obligaciones — los segmentos Presupuestos/Metas del anexo §4.1 dependen de PR-08/PR-10, que no existen todavía, y no eran parte de la entrada de esta ficha (eran de U-06.1, que los dejó pendientes precisamente por depender de esta reestructura).
2. **Tres autonavegaciones actualizadas a las nuevas keys** ([screens/Home/index.tsx](../src/screens/Home/index.tsx), [screens/Transactions/CreateAndEdit/index.tsx](../src/screens/Transactions/CreateAndEdit/index.tsx), [screens/Payments/index.tsx](../src/screens/Payments/index.tsx)): `navigation.navigate("Home", { screen: "Transacciones" })` → `"Movimientos"` (las dos primeras) y `{ screen: "Pagos" }` → `"Plan"` (la tercera, código v1 de `Payments/index.tsx` que sigue sirviendo a los usuarios sin cutover). `npx tsc --noEmit` es la red de regresión real aquí: `BottomTabParamList` tipa esos literales, así que cualquier referencia olvidada a una key vieja habría roto la compilación.
3. **"Mover Configuración fuera de la barra inferior" — verificado, no requirió cambio**: `BottomTabParamList` ya no incluía `Configuración` como tab antes de esta sesión (`Configuration` ya vivía solo como pantalla de `RootStack`, accesible desde `AppBarMenu`). No hay evidencia de cuándo se movió; se confirma aquí por primera vez como parte explícita del criterio de cierre de esta ficha.
4. **"Registrar las rutas secundarias del §4.2" — alcance acotado a lo ya construido**: de la lista del §4.2, `Accounts`/`CreateAccount` (cuentas), `CreateAndEditTransactions`/`CreateTransactionV2`/`TransactionDetailV2` (movimiento) y `CreateBillV2` (obligación) ya estaban registradas en `RootStackParamList` antes de esta sesión y siguen sin huérfanos ni duplicados tras el rename. **No se crean pantallas nuevas** para "Transferir", "detalle de cuentas" ni "Filtros en bottom sheet": esas rutas no tienen pantalla construida todavía (U-04.5 "UI de Cuentas" y U-05.5 "Filtros en bottom sheet" son sesiones futuras, ninguna ejecutada), y la entrada de esta ficha no pide construirlas — pide "registrar rutas", no diseñarlas; inventar pantallas sin Figma/anexo violaría la regla de no adelantar módulos de PRs posteriores. Mismo criterio para "Presupuestos"/"Metas"/"Miembros e invitaciones"/"Gastos entre amigos": dependen de PR-08/PR-10/PR-11/PR-12, ninguno construido.
5. **ADR de fuente única de verdad de navegación**: ya estaba resuelta por [ADR-0001](adr/0001-estrategia-de-navegacion.md) (S-00.5, actualizada en S-01.5 tras retirar `expo-router`), que además ya citaba a U-05.1 por nombre como la sesión que construiría sobre React Navigation sin reabrir esa decisión. No requirió cambios.
6. **Corregidas, a pedido explícito del usuario, dos incidencias visuales documentadas como "bug real, no corregido" en los Riesgos y pendientes de S-06.5** (no son parte del alcance original de esta ficha, pero se resolvieron en el mismo cierre):
   - **Overflow del encabezado de `BillsListV2` a 360dp/texto ampliado** (riesgo 3 de S-06.5): `styles.header` ([screens/Payments/BillsListV2/index.tsx](../src/screens/Payments/BillsListV2/index.tsx)) gana `flexWrap: "wrap"`, así que el botón "Agregar obligación" pasa a una segunda línea en vez de recortarse contra el borde derecho.
   - **Texto invisible en `AppButton variant="outlined"` durante la animación de presionado** (riesgo 4 de S-06.5): el fondo interpolaba hacia `toneColor` al presionar mientras el texto se quedaba fijo en ese mismo `toneColor` ([components/AppButton/index.tsx](../src/components/AppButton/index.tsx)). Como `Typography` renderiza un `Text` plano (no `Animated.Text`), no es seguro animar `color` con el mismo `Animated.Value` del fondo; en su lugar, un estado `isPressed` derivado de los mismos disparadores (`handlePress`/`handleRelease`) alterna el color de texto a `colors.backgrounds.base` mientras el fondo está lleno, igual que ya hacía la variante `contained`. No toca la deuda ya documentada del anexo §6.4 (`useNativeDriver: true` en una animación de color, `Animated.Value` creado en cada render) — esa migración sigue siendo U-04.2.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **89 suites / 631 pruebas** (629 previas de S-06.5 + 2 nuevas: `AppButton` — color de texto de `outlined` al presionar/soltar — y `BillsListV2` — `flexWrap` del encabezado).
4. `npm run test:rules` → verde, **106/106, sin cambios** (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, 1990 módulos (mismo conteo que S-06.5: ningún módulo nuevo, solo renombres y estilos).
6. **Evidencia visual en dispositivo, capturada a pedido explícito del usuario en una segunda pasada de la misma sesión** (anexo §12.3): el usuario pidió el recorrido visual después del cierre inicial. Se levantó Metro (`--dev-client`) + Firebase Emulator Suite (Auth+Firestore) sobre el AVD `Pixel_4a` que S-06.5 había dejado corriendo; `.env` local se apuntó al emulador (`EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true`/`EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2`) y se sembró un usuario de prueba nuevo por Admin SDK (script temporal, no commiteado, mismo criterio que S-06.3/S-06.4/S-06.5) con espacio personal, cuenta "Nequi", categoría "Vivienda" y `cutoverFlags` en `schemaVersion: 2` para que el tab "Plan" resuelva `BillsListV2`. **Hallazgo operativo, no de código**: `TaskStop` sobre los procesos de Metro/emuladores no mata el proceso Node/Java real en Windows (deja un huérfano escuchando el puerto) — dos veces durante esta corrida un reinicio se topó con `EADDRINUSE`/necesitó `Stop-Process` manual sobre el PID real (`netstat -ano` + `Get-Process`) para liberar 8081/8080/9099/4000; documentado aquí porque se repitió, no es un evento aislado. Un primer intento de login del usuario falló con el mensaje genérico de `Login/index.tsx` ("Error al iniciar sesión. Por favor, intente nuevamente") porque la app dev-client seguía con el bundle anterior (apuntando a producción) en memoria — un cambio de `.env` no se recoge con Fast Refresh, hace falta bundle nuevo; corregido con `adb shell am force-stop`+relanzamiento del paquete (`com.easyexpenses.app`), confirmado con un bundle nuevo de 2135 módulos y una verificación REST directa contra el Auth emulator (`accounts:signInWithPassword`) antes de que el usuario reintentara. **Confirmado por el usuario en vivo**: el tab bar muestra los 4 tabs con las etiquetas nuevas (`Movimientos`/`Plan`) y los dos fixes visuales de S-06.5 se reflejan correctamente. Cierre de la corrida: Metro y los emuladores de Firebase detenidos (incluyendo los procesos huérfanos), `.env` revertido a producción (diff verificado contra el respaldo antes de restaurar), script temporal de siembra borrado, `git status` limpio. El AVD `Pixel_4a` se dejó corriendo. El usuario de prueba (`u051.visual@easyexpenses.test`) solo existía en el emulador efímero de esta corrida — se perdió al detener los emuladores, igual que el de S-06.5.

**Riesgos y pendientes**:

1. **Los segmentos Presupuestos/Metas de la tab "Plan" siguen sin construirse**: dependen de PR-08/PR-10. La entrada de U-06.1 los pedía "mostrando solo los disponibles por feature flag", pero no existe ningún mecanismo de feature flag en el código hoy (verificado por grep) — cuando PR-08/PR-10 empiecen, esa sesión también necesita decidir cómo condicionar la visibilidad del segmento, no solo construir la pantalla.
2. **El resumen de "vencido / vence esta semana / total próximo" de U-06.1 sigue sin construirse** — bloqueado por la falta de un umbral de días documentado (mismo riesgo que dejó abierto U-06.1).
3. **Riesgo 5 de S-06.5 (`TransactionsListV2` no distingue transacciones `void`) queda deliberadamente fuera de esta sesión**: el propio cierre de S-06.5 lo etiqueta como "hallazgo, no bug" y deuda heredada de S-05.6/S-05.7, no como algo pendiente de corregir; además requeriría una decisión de diseño (badge, tachado) que ni el anexo ni el Figma cubren hoy. Se deja documentado, no se inventa una solución visual sin fuente de verdad.
4. **Acceso a Cuentas sigue siendo solo vía Configuración**, no vía "tarjeta de saldo en Inicio" ni "menú del espacio" como describe el §4.2 — ambos puntos de acceso dependen de sesiones no ejecutadas (U-09.1 rediseño de Inicio, U-04.4 selector de espacio). Tocar `Home`/`Configuration` para adelantar ese acceso habría sido rediseño de pantalla fuera del alcance declarado de esta ficha.

Siguiente sesión: **U-05.2 — Lista de Movimientos** (`L`, se ejecuta junto a S-05.6) o continuar en la otra rama disponible desde S-06.5, **S-07.1 — RecurringRule y generación idempotente** (PR-07) — ambas válidas, sin dependencia entre sí.

### U-05.2 — Lista de Movimientos 🎨 · `L` (ejecutada 2026-08-16)
- **Nodos**: `14:711`, `16:261`, `16:447`, `16:565`.
- **Entrada**: encabezado con periodo y búsqueda; segmentos Todos, Ingresos, Gastos y Transferencias con scroll horizontal si no caben; chips activos de cuenta, categoría, miembro y estado; orden etiquetado como "Más recientes" y "Más antiguos" en vez de "ascendente/descendente" — y sin los errores de copy "Ascendete"/"Descendiente"; lista virtualizada agrupada por fecha; fila con nombre, cuenta/categoría, fecha, monto y tipo, sin truncar por cantidad de caracteres (`numberOfLines` y `ellipsizeMode`).
- **Salida**: la lista deja de ser un `ScrollView` con filtros recalculados por render.
- **Cierre**: el FAB no tapa la última fila ni la navegación; abrir el menú de una fila **no** activa el detalle de esa fila; las cifras coinciden con detalle y reportes.
- **Se ejecuta junto a**: S-05.6 — ya cerrada sola (2026-08-13), así que esta ficha corre de forma independiente. Elegida sobre la otra rama disponible (S-07.2) a pedido explícito del usuario.

**Acciones realizadas**:

1. **Reescritura completa de [TransactionsListV2/index.tsx](../src/screens/Transactions/TransactionsListV2/index.tsx)** sobre tokens/primitivas (mismo patrón que U-04.5): `ScreenScaffold` + `AppTopBar` (título "Movimientos", sin `onBack` por ser raíz de tab) + `SpaceSwitcher` en el slot de espacio activo. `FlatList` → `SectionList` agrupada por fecha (acción 3). `AppTextInput`/`AppComboBox` (deuda §6.4) → `TextField` (buscar) y un nuevo componente local `FilterSheetChip` (periodo/cuenta/categoría/estado). `TransactionRow` reescrita con `Typography`/`color`/`spacing`/`radius` en vez de `colors` crudo, **sin `numberOfLines` en título ni subtítulo** (criterio explícito de la ficha) y con `StatusBadge` ("Anulada") cuando `status === "void"`.
2. **Segmentos de tipo** (Todos/Ingresos/Gastos/Transferencias): fila de `FilterChip` en `ScrollView` horizontal, filtro client-side (ver punto 4, mismo criterio que la búsqueda de S-05.6).
3. **Agrupación por fecha** nueva ([transactionGrouping.ts](../src/features/transactions/transactionGrouping.ts), pura, testeada con `now` inyectable): `groupTransactionsByDate` abre una sección cada vez que cambia la clave de día (`dateKeyInTimeZone`, zona del espacio) respecto de la anterior — asume la lista ya viene ordenada (por eso no reagrupa fechas repetidas en tramos no consecutivos). Etiquetas "Hoy"/"Ayer"/`"D de mes"` (+ año si no es el actual). Como la fecha ya la da el encabezado de sección, la fila individual muestra la **hora** (`TransactionRow`), no la fecha completa — interpretación de "fecha" en la fila una vez que existe agrupación, no una desviación del anexo (documentado aquí, no una pantalla nueva sin fuente).
4. **`FilterSheetChip`** (local a la pantalla, genérico): chip disparador + `BottomSheet` con lista de opciones, aplicación **inmediata** al tocar una opción (nunca "confirmar", un único modelo en las cuatro instancias), buscador cuando hay más de doce opciones (mismo umbral y patrón `normalize` que `SelectField`, sin extraer una utilidad compartida — tres usos son evidencia insuficiente para eso). Reutilizado para Periodo/Cuenta/Categoría/Estado; cada sheet incluye una opción "Todas/os" propia (mismo criterio que `TRANSACTION_PERIOD_OPTIONS` ya traía) para poder limpiar desde dentro del sheet, no solo con la "x" del chip.
5. **`filterTransactionsList`** nueva en [transactionListFilters.ts](../src/features/transactions/transactionListFilters.ts): un único recorrido que aplica tipo + estado + búsqueda sobre las páginas ya descargadas (plan §15). `filterTransactionsBySearch` original queda intacta (sigue teniendo su propio consumidor de pruebas). Tipo/estado **no son server-side**: agregarlos a `listTransactionsPage` multiplicaría los índices compuestos necesarios por cada combinación con cuenta/categoría — mismo criterio de alcance que S-05.6 ya dejó escrito para "cuenta no trae transferencias". Documentado como límite conocido, no bug.
6. **Orden explícito** (`order?: "asc" | "desc"`, default `"desc"`) sí es server-side: nuevo en [transactionsRepository.ts](../src/data/firebase/repositories/transactionsRepository.ts) (`listTransactionsPage`), [useTransactionsList.ts](../src/features/transactions/hooks/useTransactionsList.ts) y [queryKeys.ts](../src/data/firebase/queries/queryKeys.ts). Los dos `orderBy` (`occurredAt`, `documentId()`) cambian de dirección **juntos**, nunca uno solo — es la misma lectura inversa del índice compuesto que ya existe para `"desc"` (Firestore recorre un índice compuesto en cualquier dirección sin necesitar uno nuevo), así que `firestore.indexes.json` no cambia. Chip de orden reutiliza `FilterChip` sin sheet (binario: togglear directo, `selected` siempre `false` porque no es un filtro que se pueda "limpiar").
7. **Contador de filtros activos + "Limpiar"** (anexo §8.4, patrón de categorías): cuenta periodo/cuenta/categoría/tipo/estado (no la búsqueda, que tiene su propio campo); botón "Limpiar (N)" visible solo con `N > 0`, resetea esos cinco sin tocar el texto de búsqueda.
8. **Bug real encontrado y corregido en el mismo cierre** (no estaba en el alcance original, pero bloqueaba el criterio "el filtro persiste solo dentro del espacio... correspondiente" de esta misma ficha): cambiar de espacio con `SpaceSwitcher` **sin desmontar la pantalla** dejaba `accountId`/`categoryId` de un espacio filtrando silenciosamente (sin resultados) en el espacio nuevo, porque el estado de filtros es local a la pantalla y no reaccionaba a `activeSpaceId`. Corregido con un `useEffect([activeSpaceId])` que resetea los seis filtros (incluida la búsqueda) al cambiar de espacio.
9. **FAB**: se reutiliza `SpeedFabView` tal cual (ingreso/gasto, sin "Transferencia" — decisión explícita: el rediseño del punto de entrada de creación con selector de tipo primero es U-05.3, no esta ficha). `contentContainerStyle.paddingBottom` del `SectionList` (`FAB_CLEARANCE = 95 + 56 + 16`) para que la última fila no quede tapada — verificado en dispositivo con texto normal y ampliado (acción 11).
10. **"Miembro" no se construyó**: el anexo pide chips de "cuenta, categoría, miembro y estado", pero no existe ninguna fuente de datos de miembros todavía (PR-11 — Espacios familiares, S-11.x — no está construido; `paidByMemberId` existe en el modelo pero sin ningún flujo que lo escriba desde la UI). Construir el chip sin datos reales habría sido un filtro decorativo — se deja documentado como pendiente explícito de PR-11, no un olvido.
11. **Evidencia visual real en dispositivo** (anexo §12.3, a pedido explícito del usuario antes de cerrar la sesión): Firebase Emulator Suite (Auth+Firestore) + Metro (`--dev-client`) sobre el AVD `Pixel_4a`, `.env` apuntado al emulador (`EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true`/`HOST=10.0.2.2`). Usuario de prueba nuevo (`u052.visual@easyexpenses.test`) sembrado por Admin SDK (script temporal `scripts/tmp-seed-u052.ts`, no commiteado): espacio personal, cuenta "Nequi", categorías "Mercado"/"Salario", cinco movimientos (ingreso, gasto con `payee` largo para probar "sin truncar", uno **anulado**, una transferencia, uno de hace 6 días) y `cutoverFlags` en `schemaVersion: 2`. **Confirmado en vivo**: los 4 tabs con "Movimientos" ya resuelve esta pantalla; segmentos y chips visibles con scroll horizontal; el payee largo ("Supermercado La Colombiana de la esquina del barrio") se ve completo en 3 líneas, sin truncar; agrupación "Hoy"/"Ayer"/"14 de agosto"/"10 de agosto" correcta; fila anulada con badge "Anulada" y monto atenuado (no rojo/verde); fila de transferencia "Nequi → Sin asignar" sin signo; abrir el sheet de "Cuenta", elegir "Nequi", aplica de inmediato (skeleton visible durante el refetch) y el chip pasa a "Cuenta: Nequi ✕"; el botón "x" del chip limpia el filtro. Con `font_scale` del sistema en 1.3 (texto ampliado): la última fila tras hacer scroll hasta el final sigue completamente libre del FAB (criterio de cierre verificado explícitamente); un overlap transitorio del FAB sobre una fila intermedia en la posición de scroll inicial es el mismo patrón ya existente en v1/otras pantallas con FAB flotante (no es el criterio de la ficha, que es sobre la última fila). Cierre de la corrida: `font_scale` revertido a 1.0, app detenida, Metro y ambos emuladores (Firebase + Android) detenidos — verificado que los procesos reales de Windows (no solo la tarea en segundo plano) liberaron los puertos 8081/8080/9099/4000/4400/4500/9150 antes de continuar, mismo hallazgo operativo que U-05.1. `.env` restaurado (diff verificado contra el respaldo), script temporal de siembra borrado, `git status` limpio. El AVD `Pixel_4a` se dejó corriendo.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint` → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **121 suites / 898 pruebas**. Nuevo: `transactionGrouping.test.ts` (8, incluye "Hoy"/"Ayer"/mismo año/otro año/orden ascendente/no reagrupar tramos no consecutivos), 4 pruebas nuevas en `transactionListFilters.test.ts` (`filterTransactionsList`: sin filtros, tipo, estado, combinado con búsqueda), 1 prueba nueva en `transactionsRepository.test.ts` (`order: "asc"` invierte ambos `orderBy`), `TransactionsListV2/index.test.tsx` reescrito (15 pruebas: skeleton/error/vacío, agrupación por fecha con ids estables, búsqueda sin nueva consulta, segmento de tipo client-side, chip de estado, filtro de cuenta con nueva consulta, **reset de filtros al cambiar de espacio activo**, toggle de orden pide `order: "asc"`, "Limpiar" no toca la búsqueda, paginación con cursor, navegación a detalle, badge "Anulada", dataset de 200 fixtures agrupado).
4. `npm run test:rules` → verde, **128/128, sin cambios** (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, 2022 módulos (+22 sobre S-07.1: `SectionList`/nuevo grafo de `features/transactions`).

**Riesgos y pendientes**:

1. **Chip de "miembro" sin construir** (punto 10 de acciones): bloqueado por PR-11 (Espacios familiares, S-11.x), no por esta ficha. Cuando exista una fuente real de miembros, agregar el quinto `FilterSheetChip` es directo con el patrón ya construido.
2. **Tipo/estado se filtran client-side, no server-side** (punto 5): con muchas transacciones de un tipo minoritario, una página de 20 puede mostrar pocas filas visibles hasta que el usuario haga scroll varias veces — mismo tipo de límite que S-05.6 ya documentó para cuenta/transferencias, no una regresión nueva.
3. **`spaces/{spaceId}/transactions` sigue sin cutover real para el resto de usuarios** (riesgo arrastrado desde S-05.2 en adelante): esta sesión no cambia ese estado, solo valida contra el emulador y el único usuario ya migrado en S-05.8b.
4. **"Transferencia" no está en el FAB** (punto 9): decisión explícita, se resuelve cuando U-05.3 rediseñe el punto de entrada de creación.
5. **Overlap transitorio del FAB sobre filas intermedias con texto ampliado** (punto 11): patrón ya existente en el resto de la app (FAB flotante de posición fija sobre contenido con scroll), no introducido por esta sesión ni parte de su criterio de cierre (que es específicamente sobre la última fila, verificado). Rediseñar el FAB como primitiva es trabajo de otra sesión (posiblemente U-13.2/responsive).

Siguiente sesión: **U-05.3 — Formulario de movimiento v2** (`L`, se ejecuta junto a S-05.5 — ya cerrada sola, correría independiente igual que esta) o continuar la otra rama disponible desde S-07.1, **S-07.2 — Ciclo de vida de las reglas** (PR-07) — ambas válidas, sin dependencia entre sí.

### U-05.3 — Formulario de movimiento v2 🎨 · `L` (ejecutada 2026-08-16)
- **Entrada**: orden del anexo §8.4 — selector gasto/ingreso/transferencia primero, porque cambia el resto del formulario; monto con `AmountField`; cuenta origen/destino según tipo; categoría cuando aplique; fecha y hora; comercio/pagador opcional; naturaleza fija/variable solo para gasto; nota; y "Hacer recurrente" creando una regla separada. Aplicar las reglas de formulario del §7.2: mostrar solo campos aplicables en vez de deshabilitar bloques sin explicación, CTA sticky que se mueve con el teclado y respeta safe area, foco al primer error anunciado al lector de pantalla, **no** seleccionar cuenta ni categoría en silencio (sugerir recientes), guardar el valor canónico y no la cadena formateada, y confirmar antes de abandonar con cambios.
- **Salida**: un formulario que no comparte pantalla con el listado y que corresponde al modelo v2.
- **Cierre**: una transferencia no ofrece categoría; el teclado nunca cubre el CTA ni el error; un fallo de mutación conserva los valores.
- **Se ejecuta junto a**: S-05.5 — ya cerrada sola (2026-08-13), así que esta ficha corre de forma independiente.

**Decisión consultada con el usuario antes de implementar**: el anexo pide "Hacer recurrente, creando una regla separada" como campo del formulario v2, pero registrar hoy una transacción real y a la vez crear una `RecurringRule` (S-07.1) cuyo ancla (día de la semana/mes) coincide con hoy generaría, una vez S-07.2 construya la UI de confirmar/omitir, una `RecurringOccurrence` "pending" para ese mismo día — indistinguible en apariencia de la transacción ya registrada a mano. Se consultó con el usuario cómo resolverlo; eligió la opción recomendada: la regla nace con `recurrence.startsAt` en el **siguiente** ciclo del patrón, nunca en el día de la transacción manual, de modo que el motor de recurrencia (`computeRecurrenceOccurrenceDates`) jamás genera una ocurrencia para ese día. Implementado en `resolveRecurrenceStart` (punto 3 de abajo).

**Ejecutado con Codex** (`codex:rescue`), a pedido explícito del usuario. Primer intento fallido de raíz por un problema de entorno ajeno al contenido de la tarea: el sandbox de Codex no podía lanzar PowerShell (`CreateProcessAsUserW` error 1920 sobre el alias `WindowsApps\pwsh.exe`) — no llegó a leer ni un archivo, cero cambios. El usuario corrigió variables de entorno y un segundo intento (idéntico brief) corrió de punta a punta contra `C:\Program Files\PowerShell\7\pwsh.exe`, implementó las seis secciones del encargo y ejecutó su propia validación. Esta sesión no confió en ese reporte a ciegas: se leyó el diff completo de los 11 archivos (7 modificados + 4 nuevos) contra el plan original, y se repitieron **de forma independiente** las cuatro validaciones — mismos resultados exactos que reportó Codex.

**Acciones realizadas**:

1. **Reescritura completa de [CreateTransactionV2/index.tsx](../src/screens/Transactions/CreateTransactionV2/index.tsx)** sobre tokens/primitivas (mismo patrón que U-04.5/U-05.2): `ScreenScaffold` + `AppTopBar` (con `onBack`, a diferencia de `TransactionsListV2` por no ser raíz de tab) + `AmountField`/`SelectField`/`DateTimeField`/`TextField`. Selector de tipo (Gasto/Ingreso/Transferencia) como fila horizontal de `FilterChip` — mismo patrón de segmentos ya usado por `TransactionsListV2` (U-05.2) — en vez de un `SelectField` oculto tras un sheet, porque el anexo §7.2 exige que "la decisión que cambia el resto del formulario" vaya primero y visible, no escondida. Bloqueado (texto plano) al editar, mismo criterio que `CreateAccount`/la versión anterior de esta pantalla. Único campo que queda en un input legado: `AppTextInput` para "Nota" — `TextField` (U-04.3) no soporta `multiline`/`numberOfLines`, verificado antes de decidir, no una suposición.
2. **`DateTimeField variant="datetime"`** sustituye a `AppDateField` + el parche `combineDateKeepingTime`: ahora hay selector de hora real (picker de dos pasos, U-04.3), resolviendo el pendiente #3 que S-05.5 había dejado explícito ("Fecha y hora" quedaba aproximado, sin control de hora real).
3. **`resolveRecurrenceStart`** nueva ([features/recurrence/resolveRecurrenceStart.ts](../src/features/recurrence/resolveRecurrenceStart.ts), pura, 6 pruebas): busca con un horizonte generoso (3 ciclos) sobre `computeRecurrenceOccurrenceDates` (S-07.1) y devuelve la primera fecha cuya clave de calendario (zona del espacio) difiere de la del día de la transacción — implementa la decisión consultada arriba.
4. **`useCreateRecurringRule`** nuevo ([features/recurrence/hooks/useCreateRecurringRule.ts](../src/features/recurrence/hooks/useCreateRecurringRule.ts)), mismo patrón que `useCreateBill` (S-06.4): primer consumidor de escritura de `createRecurringRule` (S-07.1 la había dejado sin hook — "no hay pantalla que cree un RecurringRule todavía"). Nueva query key `queryKeys.recurringRules(spaceId)`. **No** se llama a ningún "materialize" desde el formulario — `materializeSpaceRecurrences` ya corre sola al arrancar la app (S-07.1, `AuthProvider`) y recogerá la regla nueva en el siguiente lanzamiento; llamar a materializar aquí habría sido decidir semántica de PR-07 (S-07.2) desde una sesión de PR-05.
5. **Sección "Hacer recurrente"** (`AppSwitch`, solo al crear y solo para ingreso/gasto — `RecurringRuleType` no admite transferencia, y al editar la sección no se muestra igual que el tipo queda bloqueado): frecuencia/intervalo/día de la semana o del mes/fin (nunca, fecha o número de ocurrencias) — mismos campos y semántica que `CreateBillV2.tsx` (S-06.4) reconstruidos sobre `SelectField`/`TextField`/`DateTimeField` en vez de los componentes legados de esa pantalla (que sigue sin migrar, es alcance de U-06.2).
6. **Validación por campo + scroll al primer error** (anexo §7.2, no implementado en ningún formulario del proyecto hasta ahora): cada campo validable tiene su propio `error`/`errorText` (antes solo el monto lo tenía; cuenta/categoría/transferencia usaban `Alert.alert` genérico). `handleSave` valida todo en una sola pasada, marca todos los campos inválidos a la vez y hace scroll (`ScrollView` con ref + posiciones capturadas por `onLayout`) solo al primero — el mensaje ya viaja anunciado al lector de pantalla porque `TextField`/`SelectField`/`DateTimeField` ya traían `accessibilityLiveRegion="polite"` en su texto de error (U-04.3), sin trabajo de accesibilidad adicional.
7. **`ScreenScaffold` gana `footer` opcional** ([components/ScreenScaffold/index.tsx](../src/components/ScreenScaffold/index.tsx), cambio aditivo): se renderiza fuera del área con scroll pero dentro del mismo `KeyboardAvoidingView`, así el CTA queda fijo y sube con el teclado (iOS `behavior="padding"`, Android por `windowSoftInputMode=resize`) sin duplicar el inset inferior que ya reserva el `SafeAreaView` raíz. Ningún caller existente (`CreateAccount`, `Transfer`, `AccountDetail`, etc.) cambia de comportamiento al no pasar la prop — verificado con sus propias pruebas.
8. **Confirmar antes de abandonar con cambios** (anexo §7.2, primera vez en el proyecto): `navigation.addListener("beforeRemove", ...)` + una ref `isDirty` (marcada por cualquier `onChange`/`onValueChange` real de un campo) que, si está sucia, cancela la navegación y pide confirmar con `Alert.alert`; se limpia justo antes del `goBack()` programático tras un guardado exitoso para no auto-bloquearse.
9. **FAB gana "Transferencia"** ([components/FABButtom/index.tsx](../src/components/FABButtom/index.tsx)): tercera opción del speed-dial, visible **solo** cuando `dataVersion === "v2"` (v1/`CreateAndEditTransactions` no tiene concepto de transferencia) — resuelve el pendiente #4 que U-05.2 había dejado explícito ("se resuelve cuando U-05.3 rediseñe el punto de entrada de creación"). El componente se mantiene en su estilización legada de colores crudos tal cual (mismo criterio ya documentado por U-05.2), solo se agregó la opción nueva con el mismo patrón visual.
10. **Moneda/zona horaria vía `useActiveSpace()`** en vez del `useStore`+`useUserSpaces` manual anterior — mismo patrón ya usado por `Transfer.tsx`/`AccountDetail`.

**Resultados de validación** (ejecutados por Codex y repetidos de forma independiente en esta sesión, mismos números):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **123 suites / 913 pruebas** (121/898 previas de U-05.2 + nuevas: `resolveRecurrenceStart.test.ts` (6), `FABButtom/index.test.tsx` (nuevo, antes sin pruebas), `ScreenScaffold/index.test.tsx` (+footer), `CreateTransactionV2/index.test.tsx` reescrito (18 escenarios: creación/validación por campo/scroll al primer error/transferencia/sugerencias recientes/recurrencia con `startsAt` desplazado/fallo aislado de la regla sin perder la transacción/confirmar-antes-de-salir/edición)).
4. `npm run test:rules` → no ejecutado, fuera de alcance explícito (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, 2024 módulos, 6.6 MB.

**Riesgos y pendientes**:

1. **"Hacer recurrente" solo en creación, nunca al editar** — mismo criterio que el tipo bloqueado al editar; decisión de alcance explícita, no un olvido.
2. **La regla nueva no materializa ocurrencias de inmediato**: depende de `materializeSpaceRecurrences` en el próximo arranque de la app (S-07.1), no hay llamada inmediata desde este formulario — decisión deliberada para no adelantar semántica de S-07.2 (ver "Decisión consultada" arriba). S-07.2 debe conocer la convención de `resolveRecurrenceStart` (el primer ciclo generado nunca coincide con el día de la transacción manual) al diseñar la UI de confirmar/omitir.
3. **"Registrar movimiento" desde `AccountDetail` sigue sin preseleccionar cuenta** — pendiente arrastrado de U-04.5, fuera de alcance de esta sesión otra vez (instrucción explícita al no tocar esa pantalla).
4. **`SpeedFabView` sigue sin migrar a tokens** — solo se agregó la opción de transferencia con el mismo estilo legado; migrarlo completo es trabajo de otra sesión (candidato U-13.2, mismo criterio que U-05.2 ya había dejado escrito).
5. **Sin evidencia visual de dispositivo/emulador real (anexo §12.3)**: sesión explícitamente de código, sin arrancar Metro/emuladores ("no arranques ni reinicies Metro" es instrucción permanente del usuario). Sustituto: 18 escenarios de `react-test-renderer` sobre la pantalla nueva más las cuatro validaciones — mismo nivel que S-05.5 usó cuando construyó el formulario funcional sin evidencia en vivo.

Siguiente sesión: **U-05.4 — Detalle de movimiento** (`M`, se ejecuta junto a S-05.7 — ya cerrada sola desde 2026-08-13, correría independiente igual que esta) o continuar la otra rama disponible desde S-07.1, **S-07.2 — Ciclo de vida de las reglas** (PR-07) — ambas válidas, sin dependencia entre sí.

### U-05.4 — Detalle de movimiento · `M` (ejecutada 2026-08-17)
- **Entrada**: sustituir el modal reducido de "nota" por una ruta o sheet de detalle real que muestre tipo, estado, monto, cuenta, categoría, fecha, autor y entidad vinculada; acciones duplicar, editar y anular según las reglas del dominio; una transferencia muestra `Origen → Destino` y no usa categoría.
- **Salida**: trazabilidad visible por movimiento.
- **Cierre**: las acciones de la fila y del detalle no compiten entre sí; anular pide confirmación con la consecuencia explicada.
- **Se ejecuta junto a**: S-05.7 — ya cerrada sola (2026-08-13), así que esta ficha corre de forma independiente.

**Bug real encontrado antes de empezar, corregido en su propio commit (`8c362cd`), no mezclado con esta sesión**: U-05.3 le había dado a `CreateTransactionV2` su propio `AppTopBar`, pero `navigation/index.tsx` seguía configurando un header nativo (título dinámico + `BackButtonHeader`) para esa misma ruta — header duplicado al navegar desde el FAB. Corregido con `headerShown: false`, mismo criterio que `Accounts`/`CreateAccount`/`AccountDetail`/`AccountTransfer` (U-04.5). Detectado al revisar `navigation/index.tsx` antes de escribir el brief de esta ficha, porque `TransactionDetailV2` tenía el mismo defecto latente (header nativo fijo "Detalle" + `BackButtonHeader`) y esta sesión estaba a punto de repetirlo si no se arreglaba primero.

**Ejecutado con Codex** (`codex:rescue`, hilo nuevo — U-05.3 y esta sesión son tareas independientes, sin contexto de conversación compartido). Corrió de punta a punta en un intento, ~10 minutos. Mismo protocolo que U-05.3: no se confió en su reporte a ciegas — se leyó el diff completo de los 3 archivos contra el brief original y se repitieron de forma independiente las cuatro validaciones, mismos resultados exactos.

**Acciones realizadas**:

1. **Fix del header duplicado de `TransactionDetailV2`** ([navigation/index.tsx](../src/navigation/index.tsx)): mismo arreglo que `CreateTransactionV2` (ver arriba), incluido en el mismo commit que esta sesión porque es literalmente lo que la pantalla necesita para poder mostrar su propio `AppTopBar` sin duplicarse.
2. **Reescritura completa de [TransactionDetailV2/index.tsx](../src/screens/Transactions/TransactionDetailV2/index.tsx)** sobre tokens/primitivas (mismo patrón que `AccountDetail`, la pantalla de detalle más cercana ya migrada): `ScreenScaffold scroll` + `AppTopBar` ("Detalle de movimiento", con `onBack`). Toda la lógica de dominio (`canEdit`/`canVoid`/`canConfirm`, `changeStatus`, payloads de navegación de editar/duplicar, `buildDuplicateTransactionDraft`) queda intacta — cambio puramente visual.
3. **Estado de carga nuevo**: mientras `accountsQuery`/`categoriesQuery` siguen en vuelo, la pantalla mostraba de inmediato "Sin cuenta"/"Sin categoría" para una transacción que sí tiene cuenta/categoría (bug real de UX heredado de S-05.7, no documentado hasta ahora) — corregido con un bloque `Skeleton` (5 placeholders, mismo criterio que `AccountDetail`) antes de renderizar el contenido real, satisfaciendo el anexo §7.1 ("no mostrar 'sin datos' mientras la query sigue pendiente").
4. **Badges reemplazados por `StatusBadge`** (forma genérica `{label, tone, icon}` de U-04.5): badge de tipo (`tone="neutral"`, ícono según dirección) y badge de estado — `Anulada` reutiliza exactamente `{label:"Anulada", tone:"negative", icon:"block"}`, la misma combinación que `TransactionsListV2`/`TransactionRow` (U-05.2) ya usa para la fila, así lista y detalle quedan visualmente consistentes.
5. **Confirmación de "Anular" migrada de `Alert.alert` a `ConfirmDialog`** (primitiva designada por el anexo §6.1 para esto; §7.3: "la confirmación debe nombrar el elemento y explicar la consecuencia", "CTA destructivo con texto explícito"): mismo patrón que el flujo de archivar de `AccountDetail`. Título "Anular movimiento", mensaje nombra monto y fecha del movimiento concreto (una transacción no tiene nombre propio para citar, a diferencia de una cuenta), `confirmLabel="Anular movimiento"` (no solo "Anular"), `tone="destructive"`.
6. **`DetailRow` y el resto del archivo migrados** de `colors` (legado) a `color`/`spacing`/`radius` (`@/src/shared/theme/*`) — mismos valores, sin cambio visual salvo donde el criterio de color difiere del legado (`color.negative` en vez de `colors.error.main`, mismo hex).

**Resultados de validación** (ejecutados por Codex y repetidos de forma independiente en esta sesión, mismos números):

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **123 suites / 914 pruebas** (913 previas de U-05.3 + 1 nueva: skeleton de carga en `TransactionDetailV2`; la prueba de "Anular" existente se adaptó al flujo de `ConfirmDialog` — abrir el diálogo no llama a `updateTransaction`, tocar "Anular movimiento" dentro del diálogo sí — sin sumar un caso nuevo, las 9 pruebas originales de S-05.7 se conservan todas).
4. `npm run test:rules` → no ejecutado, fuera de alcance explícito (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, 2024 módulos, 6.6 MB (mismo conteo que U-05.3: ningún módulo nuevo, solo cambios de implementación dentro de archivos ya alcanzables).

**Riesgos y pendientes**:

1. **"Autor" sigue mostrando el uid crudo cuando no es el usuario actual**: riesgo ya documentado por S-05.7, sin cambios — sigue bloqueado por PR-11 (miembros de espacio), hoy siempre resuelve "Tú" porque todo espacio es personal.
2. **Sin evidencia visual de dispositivo/emulador real (anexo §12.3)**: sesión explícitamente de código, sin arrancar Metro ("no arranques ni reinicies Metro" es instrucción permanente del usuario). Sustituto: 10 escenarios de `react-test-renderer` (9 preexistentes + skeleton nuevo) más las cuatro validaciones.
3. **`spaces/{spaceId}/transactions` sigue sin cutover real para el resto de usuarios** (riesgo arrastrado desde S-05.2 en adelante) — esta sesión no cambia ese estado.

Siguiente sesión: **U-05.5 — Filtros en bottom sheet** (`M`) cierra el bloque de Movimientos (PR-05) del track UI, o continuar la otra rama disponible desde S-07.1, **S-07.2 — Ciclo de vida de las reglas** (PR-07) — ambas válidas, sin dependencia entre sí.

### U-05.5 — Filtros en bottom sheet 🎨 · `M` (ejecutada 2026-08-16)
- **Entrada**: conservar el patrón de bottom sheet del Figma para el filtro de categorías, añadiendo contador de filtros activos, acción "Limpiar", un único modelo de aplicación (al confirmar **o** inmediato, nunca ambos mezclados) y búsqueda cuando haya más de doce opciones; retirar el popover flotante para listas largas; `FilterChip` con estado seleccionado, contador y acción de limpiar.
- **Salida**: filtros usables con muchas categorías y muchas cuentas.
- **Cierre**: el filtro persiste solo dentro de su espacio y periodo; abrir el sheet con cero resultados posibles sigue siendo comprensible.

**Hallazgo antes de escribir código**: al inspeccionar [TransactionsListV2/index.tsx](../src/screens/Transactions/TransactionsListV2/index.tsx) contra esta ficha, los seis puntos de la entrada ya estaban construidos — U-05.2 (2026-08-16, misma fecha, sesión previa) los implementó de facto al construir `FilterSheetChip` aunque su propio brief no citaba esta ficha explícitamente: contador de filtros activos + "Limpiar (N)" (`activeFilterCount`/`clearFilters`), aplicación siempre inmediata (nunca "confirmar", un único modelo en las cuatro instancias), `SEARCH_THRESHOLD = 12` con buscador condicional (`searchable = options.length > SEARCH_THRESHOLD`), `BottomSheet` (`Modal` propio) en vez de cualquier popover flotante, y `FilterChip` con `selected`/`count`/`onClear` como primitiva compartida (ya usada también en `Configuration/Accounts`). No se reescribió nada: no hay una segunda "F" pendiente por reescribir, y el plan §4 pide acotar el cambio a lo que la sesión realmente necesita, no reabrir código que ya cumple.

Lo único que faltaba era **cobertura de prueba** del umbral de doce opciones y del mensaje de "sin resultados" dentro del sheet — el criterio de cierre "abrir el sheet con cero resultados posibles sigue siendo comprensible" no tenía ningún test que lo verificara, así que no había evidencia automatizada de que el mecanismo funcionara de verdad. Se optó por no delegar a Codex (ofrecido por el usuario al abrir la sesión): con la implementación ya completa, el trabajo real era escribir tres pruebas puntuales sobre fixtures y helpers ya existentes en el archivo de test — delegar un cambio de este tamaño habría costado más en verificación del diff que escribirlo directamente.

**Acciones realizadas**:

1. **`el sheet de cuenta no muestra buscador con doce opciones o menos`**: con las dos cuentas fixture de siempre (`existingAccounts`), abre el sheet de "Cuenta" y confirma que no existe ningún `TextInput` con `accessibilityLabel="Buscar cuenta"`.
2. **`el sheet de cuenta muestra buscador y filtra opciones con más de doce cuentas`**: mockea `listAccounts` con 13 cuentas (`Cuenta 0`…`Cuenta 12`), confirma que el buscador aparece, escribe "Cuenta 7" y verifica que solo la opción coincidente sigue accesible por `accessibilityLabel` (no "Cuenta 0").
3. **`buscar dentro del sheet sin coincidencias muestra un mensaje comprensible, no una lista vacía muda`**: mismas 13 cuentas, escribe una búsqueda sin coincidencias y confirma el texto exacto `No se encontraron resultados para "xyz-inexistente".` — cierra el criterio de "cero resultados posibles sigue siendo comprensible" con una prueba real en vez de solo lectura del código.

Las tres pruebas pasaron sin tocar ningún archivo de implementación, confirmando que el mecanismo de `FilterSheetChip` (compartido entre Periodo/Cuenta/Categoría/Estado) ya satisfacía la ficha.

**Resultados de validación**:

1. `npx tsc --noEmit` → **0 errores**.
2. `npm run lint:ci` (`--max-warnings=0`) → **0 errores, 0 warnings**.
3. `npm run test:ci` → verde, **123 suites / 917 pruebas** (914 previas de U-05.4 + 3 nuevas de esta ficha, todas en `TransactionsListV2/index.test.tsx`, que pasó a 18 casos).
4. `npm run test:rules` → no ejecutado, fuera de alcance explícito (esta sesión no toca `firestore.rules`).
5. `npx expo export --platform android` → bundle **sin errores**, 6.6 MB (sin módulos nuevos: solo se agregaron casos de prueba, ningún archivo de producto).

**Riesgos y pendientes**:

1. **Sin evidencia visual de dispositivo/emulador real (anexo §12.3)**: no aplica — esta sesión no modificó ningún archivo de producto (`src/screens`, `src/components`, `src/features`), solo `TransactionsListV2/index.test.tsx`. No hay ninguna pantalla nueva ni comportamiento visual distinto que capturar; las capturas de U-05.2 (2026-08-16, mismo día) ya cubren esta misma pantalla con los mismos filtros.
2. **"Miembro" sigue sin chip** (riesgo heredado de U-05.2, punto 10 de esa ficha): sigue bloqueado por PR-11 (Espacios familiares), sin cambios aquí.
3. **`spaces/{spaceId}/transactions` sigue sin cutover real para el resto de usuarios** (riesgo arrastrado desde S-05.2): esta sesión no cambia ese estado.
4. **Umbral de doce probado solo en el filtro de "Cuenta"**, no en "Categoría"/"Periodo"/"Estado": los cuatro sheets comparten el mismo componente genérico `FilterSheetChip` (mismo archivo, misma lógica, sin ninguna rama por tipo de filtro), así que un test por instancia habría sido redundante — mismo criterio que U-05.2 ya documentó para no crear cuatro variantes del componente.

Con esta ficha se cierra el bloque de Movimientos completo (PR-05 del track UI: U-05.1…U-05.5, todas ejecutadas). Siguiente sesión: **S-07.2 — Ciclo de vida de las reglas** (`M`, PR-07) es la siguiente ficha no ejecutada en orden dentro de su bloque (S-07.1 ya cerrada 2026-08-15); la contraparte visual de ese bloque, **U-07.1 — Permisos y recordatorios**, se ejecuta junto a **S-07.3**, que depende de que S-07.2 exista primero (el ciclo de vida de la regla es la base sobre la que S-07.3 programa permisos/recordatorios) — no hay ninguna ficha UI suelta lista para ejecutarse antes que S-07.2.

## PR-06 · Plan y obligaciones

### U-06.1 — Plan: navegación y listado 🎨 · `L` (ejecutada 2026-08-14, junto a S-06.3 — parcial, ver bloqueo)
- **Nodos**: `17:1066`, `17:1309`.
- **Entrada**: transformar `Pagos` en `Plan` con segmentos progresivos Obligaciones, Presupuestos y Metas, mostrando solo los disponibles por feature flag; resumen con vencido, vence esta semana y total próximo; grupos Vencidas, Próximas, Futuras, Pagadas y Omitidas; CTA "Agregar obligación"; `BillCard` con nombre, monto, fecha de vencimiento, estado textual con icono, cuenta prevista y categoría, y acción "Marcar pagado" cuando corresponda. Separar definitivamente formulario y listado, que hoy conviven en la misma pantalla.
- **Salida**: la pantalla responde "qué debo y cuándo" en el primer scroll.
- **Cierre**: `PaymentCard` retirado; ninguna tarjeta muestra `createdAt` como si fuera el vencimiento.
- **Se ejecuta junto a**: S-06.3.

**Bloqueo real, cerrada parcial**: esta ficha depende de U-05.1 (reestructura de navegación a 4 tabs, incluyendo "Plan"), que **no se ha ejecutado**. Se construyó lo que no depende de esa reestructura — ver el detalle completo de acciones realizadas y validación en la ficha de S-06.3 (`SESIONES_POTENCIACION_EASY_EXPENSES.md`), que documenta ambas sesiones juntas (mismo código, mismo commit). Resumen de lo que quedó fuera de esta ejecución:

- **Sin tab "Plan" ni segmentos** Obligaciones/Presupuestos/Metas: se renombró solo la etiqueta visible del tab existente ("Pagos" → "Obligaciones"); la barra de 4 tabs completa es U-05.1.
- **Sin resumen** (vencido / vence esta semana / total próximo): necesita un umbral de días ("dentro de N días") que no existe en ningún lado del plan ni de `billInvariants.ts` — se prefirió no inventarlo antes de que el usuario lo confirme.
- **Sin CTA "Agregar obligación"** ni acción **"Marcar pagado"** en `BillCard`: ninguna tiene un flujo real detrás todavía (formulario = S-06.4/U-06.2; batch de pago = S-06.5/U-06.3) y el plan §4 prohíbe botones sin acción.
- **`PaymentCard` no se retiró**: sigue siendo la tarjeta real de la pantalla v1 (`Payments/index.tsx`), que todos los usuarios reales siguen viendo (ningún `Payment` real migrado a `Bill` todavía, S-06.2). Retirarla habría roto v1.
- ~~Sin evidencia visual capturada~~ **Resuelto** en la corrida de cierre de S-06.4/U-06.2 (ver ahí el detalle) — pedido explícito del usuario, emulador Android real con `cutoverFlags` en v2.

Lo que sí se completó del alcance de esta ficha: grupos Vencidas/Próximas/Futuras/Pagadas/Omitidas, `BillCard` con nombre/monto/vencimiento/estado con icono/cuenta/categoría (sin la acción de pago), y separación definitiva de listado (`BillsListV2`) y formulario (el formulario en sí es S-06.4/U-06.2, todavía no existe — pero ya no comparten pantalla con el listado, que es justamente la separación que pedía la entrada).

Siguiente sesión de este track (actualizado tras cerrar U-06.2): **U-05.1** (para desbloquear el tab "Plan" completo) o **U-06.3** (`ConfirmDialog`, junto a S-06.5) — cualquiera de las dos es válida; ninguna depende de la otra.

**Actualización — U-05.1 (2026-08-14): tab "Plan" desbloqueado, segmentos siguen sin construir.** La barra de 4 tabs completa ya existe (`Plan` reemplaza a `Pagos`/"Obligaciones" como route key y etiqueta, ver ficha de U-05.1). Lo que U-05.1 **no** resolvió, porque nunca fue su alcance: los segmentos progresivos Obligaciones/Presupuestos/Metas dentro de "Plan" (solo existe Obligaciones, vía `PaymentsGate`, porque PR-08/PR-10 no están construidos) y el resumen vencido/vence-esta-semana/total-próximo (sigue bloqueado por la falta de un umbral de días documentado). Ambos siguen abiertos para quien retome esta ficha cuando PR-08 o PR-10 arranquen.

### U-06.2 — Formulario de obligación y estados 🎨 · `M` (ejecutada 2026-08-14, junto a S-06.4)
- **Entrada**: formulario con los nueve campos del anexo §8.5, con los campos de recurrencia condicionados a la repetición elegida y recordatorios múltiples; `StatusBadge` implementando la tabla de estados: Programado (neutral), Vence hoy (warning), Vencido (negative), Pagado (positive), Omitido (muted) — cada uno con texto e icono, nunca solo color.
- **Salida**: estado de una obligación legible de un vistazo y accesible.
- **Cierre**: editar nombre o nota no reabre un pago; la UI cambia de estado **solo después** de confirmar la mutación, no de forma optimista.
- **Se ejecuta junto a**: S-06.4.

Construida junto con S-06.4 — el detalle completo de acciones/validación vive en esa ficha (`SESIONES_POTENCIACION_EASY_EXPENSES.md`, mismo código, mismo commit). Resumen desde el ángulo visual:

- **`StatusBadge`** ([StatusBadge/index.tsx](../src/components/StatusBadge/index.tsx)) construido como primitiva compartida real (anexo §6.1), no como código inline — extraído de `BillCard`, que lo consume ahora en vez de su propia copia de la tabla de estados. Los 9 campos del formulario siguen el orden exacto del anexo §8.5; recurrencia (intervalo, día de semana/mes, fin) solo aparece cuando se elige una repetición distinta de "Ninguna", y desaparece al volver a "Ninguna".
- **"Editar nombre/nota no reabre un pago"**: verificado por construcción, no por un candado añadido — el patch que el formulario envía a `updateBillOccurrence` nunca incluye el campo `status`, así que no hay ninguna ruta de código que pudiera reabrirlo. Extendido más allá del pedido explícito: cuando la ocurrencia ya es `paid`/`skipped`, el monto y el vencimiento se muestran deshabilitados/como texto estático en vez de campos editables (decisión propia, documentada en S-06.4).
- **"La UI cambia de estado solo después de confirmar la mutación"**: cumplido — no hay actualización optimista en ningún punto; `handleSave` espera (`await`) cada `mutateAsync` antes de mostrar el `Alert` de éxito y volver atrás.
- **`ConfirmDialog`** (anexo §6.1) sigue sin construirse — es U-06.3, junto a S-06.5, no esta ficha.
- ~~Sin evidencia visual todavía~~ **Resuelto**: a pedido explícito del usuario, se levantó emulador Android (`Pixel_4a`) + emuladores de Firebase + Metro para validar S-06.3 y S-06.4 juntas contra un usuario de prueba real (`cutoverFlags` en `schemaVersion: 2`, una `SpaceCategory` de gasto sembrada a mano porque un usuario nuevo no tiene ninguna todavía — hallazgo aparte, ver nota abajo). Confirmado en dispositivo: formulario de creación completo (los 9 campos en el orden del anexo, selector de categoría funcionando, guardado exitoso), la obligación aparece agrupada en "Próximas (1)" con `BillCard` mostrando nombre/categoría/monto en negativo/vencimiento/`StatusBadge` "Vence hoy", y tocar la tarjeta abre "Editar obligación" con **todos los campos precargados correctamente** — validación real del fix del bug de S-06.4 (el `useState` inicial que se congelaba vacío antes de pasar a serialización por parámetros de navegación). No se cubrió la matriz completa del anexo §12.3 (360/430 px, texto ampliado, loading/error en dispositivo) — queda pendiente de una sesión U dedicada si se requiere esa cobertura exhaustiva.

**Hallazgo de producto encontrado durante la validación, fuera de alcance de esta ficha, documentado y no corregido**: un usuario nuevo en v2 no tiene ninguna forma de crear una `SpaceCategory` (`spaces/{spaceId}/categories`) desde la UI — la pantalla de Configuración > Categorías sigue escribiendo únicamente en la colección legado v1 (`categories`, por diseño de ADR-0006/PR-05), y `migration:categories` no migra nada porque un usuario nuevo no tiene categorías legado que migrar. Sin una `SpaceCategory` de gasto, `CreateBillV2` (y cualquier formulario v2 futuro que use categorías) no tiene nada que ofrecer en el selector. No es un bug de esta sesión ni de S-06.4 — es un vacío de todo el track v2 de categorías que ninguna sesión ha cerrado todavía (PR-05 solo migra categorías legado). Candidato para una sesión de producto futura (crear/editar `SpaceCategory` desde la UI), no agendada.

### U-06.3 — Confirmaciones y acciones destructivas · `M` (ejecutada 2026-08-14, junto a S-06.5)
- **Entrada**: `ConfirmDialog` según el anexo §7.3 — `Eliminar` deja de compartir jerarquía visual con `Editar` en un popover genérico; para históricos financieros se prefiere anular, cancelar o archivar; la confirmación nombra el elemento y explica la consecuencia; el CTA destructivo usa texto explícito ("Archivar cuenta", "Anular movimiento", "Deshacer pago"). Aplicar al deshacer pago de S-06.5.
- **Salida**: ninguna acción irreversible a un solo tap.
- **Cierre**: recorrido de todas las acciones destructivas existentes verificando que ninguna se ejecuta sin confirmación nombrada.
- **Se ejecuta junto a**: S-06.5.

Construida junto con S-06.5 — el detalle completo de acciones/validación vive en esa ficha (`SESIONES_POTENCIACION_EASY_EXPENSES.md`, mismo código, mismo commit). Resumen desde el ángulo visual:

- **`ConfirmDialog`** ([components/ConfirmDialog/index.tsx](../src/components/ConfirmDialog/index.tsx)) construido como primitiva compartida real (anexo §6.1): título, mensaje (el caller nombra el elemento y explica la consecuencia, no el componente), CTA de cancelar y CTA de confirmar con `tone="destructive"` (por defecto) o `"default"`. `loading` deshabilita ambos botones y cambia el texto del CTA a "Procesando..." — capturado en vivo en el emulador. `AppButton` gana un `tone` mínimo (`"primary"`/`"destructive"`) para que el CTA destructivo se pinte de negativo real, no solo con texto explícito.
- **Aplicado a "Deshacer pago"** (`BillsListV2`): el diálogo nombra la obligación y el monto exactos (`¿Deshacer el pago de "Arriendo" por $ 800.000? Se anulará la transacción vinculada y la obligación volverá a estar programada.`) y el CTA dice "Deshacer pago", nunca "Confirmar" — cumple literalmente el criterio de cierre. Verificado en dispositivo a 360dp, 430dp y con `font_scale 1.3`: el mensaje envuelve a más líneas sin recortarse, título y botones siguen legibles en las cuatro combinaciones.
- **"Marcar pagado" no pasa por `ConfirmDialog`**, a propósito: no es una acción destructiva (crea un registro, no lo revierte) y la ficha de U-06.3 solo pide aplicar la primitiva a "deshacer pago". Ejecuta el batch directo al tocar el botón de `BillCard`, con el botón deshabilitado (`isMutating`) mientras la mutación está en vuelo — mismo criterio del anexo §7.1 ("mutación en curso: deshabilitar CTA") sin necesitar un diálogo intermedio.
- **Recorrido de las acciones destructivas existentes** (criterio de cierre): archivar/restaurar cuenta y categoría (`Configuration/Accounts`, `Configuration/CategoryManagement`), anular transacción (`TransactionDetailV2`) y cerrar sesión (`Configuration`) usan `Alert.alert` nativo, no la primitiva visual nueva — pero **ya cumplían** "nombra el elemento y explica la consecuencia" con un CTA de texto explícito antes de esta sesión (verificado leyendo cada sitio, no solo de memoria). No se migraron a `ConfirmDialog` aquí: la ficha de U-06.3 pide aplicar la primitiva "al deshacer pago de S-06.5", no reescribir cada confirmación existente de la app — hacerlo habría sido adelantar una migración fuera de alcance (anexo §6.4: "no realizar una reescritura masiva… cada módulo migra los componentes que usa"). El único sitio con jerarquía visual realmente problemática (`Eliminar`/`Editar` en el mismo popover genérico, anexo §6.4) es `PaymentCard` (v1), que sigue activo para los 13 usuarios sin migrar y fuera del alcance de este PR.
- **Evidencia visual**: mismo levantamiento en vivo que S-06.5 (emulador Android + Firebase Emulator Suite + Metro) — ver el detalle completo, incluidas las capturas a 360/430dp y texto ampliado, en la ficha de S-06.5.

---

# Bloque 2 · Valor accionable

### U-07.1 — Permisos y recordatorios 🎨 · `M` (ejecutada 2026-08-17, junto a S-07.3)
- **Entrada**: explicar el beneficio **en contexto** antes de solicitar permiso de notificaciones; si está denegado, conservar la obligación y mostrar cómo abrir Ajustes; sustituir el "Generar alerta" genérico por offsets concretos seleccionables ("7 días antes", "3 días antes", "El mismo día"); estado de permiso visible en Configuración.
- **Salida**: la UI deja de prometer una alerta que no ocurre.
- **Cierre**: denegar el permiso no impide crear ni gestionar obligaciones; ningún texto afirma que la alerta está activa cuando no lo está.
- **Se ejecuta junto a**: S-07.3.

Construida junto con S-07.3 — el detalle completo de acciones, pruebas y validación vive en esa ficha (`SESIONES_POTENCIACION_EASY_EXPENSES.md`, mismo código, mismo commit). Resumen desde el ángulo visual:

- **Explicación en contexto, nunca al iniciar**: al elegir el primer offset de “Recordatorios (opcional)” con permiso todavía no solicitado, `CreateBillV2` explica el beneficio antes de ofrecer “Activar notificaciones”; “Ahora no” conserva la selección y no bloquea guardar ni gestionar la obligación.
- **Estado denegado honesto y accionable**: cuando existe al menos un recordatorio seleccionado, la pantalla dice “Las notificaciones están desactivadas. Actívalas en Ajustes para recibir este recordatorio.” y ofrece “Abrir Ajustes”. Ningún texto presenta la alerta como activa. Los offsets concretos y `Bill.reminderOffsetsDays` ya estaban construidos por una sesión anterior; aquí solo se añadió la capa de permiso alrededor del campo existente.
- **Configuración sin rediseño**: la pantalla legado conserva su estructura y gana únicamente una sección “Notificaciones” después de moneda, con “Activadas”, “Desactivadas” o “No solicitadas todavía”; el acceso a Ajustes aparece solo al estar denegadas.
- **Cobertura visual automatizada**: pruebas de componente cubren los dos botones del rationale, ausencia de Alert con permiso concedido, helper+acción con permiso denegado, guardado sin bloqueo y los tres estados de Configuración. El comportamiento nativo real del prompt queda pendiente de un APK de dev-client reconstruido, documentado en S-07.3.

Siguiente sesión: **S-07.4 — Programación y reconciliación de alertas**, dueña de la programación/cancelación real; U-07.1 no adelanta ese alcance.

### U-08.1 — UI de presupuestos 🎨 · `M` (ejecutada 2026-08-17, junto a S-08.3 — cierra PR-08)
- **Entrada**: módulo ausente del Figma; manda el anexo §8.6. Resumen de presupuesto total y por categoría; `BudgetCard` con gastado, límite, restante, ritmo y estado; el progreso incluye **texto**, no solo barra y color; "En riesgo" compara el gasto contra el ritmo esperado del periodo, no contra el límite absoluto; tocar una categoría abre Movimientos con los filtros aplicados; formulario con periodo, alcance total/categoría, categoría condicional, límite y repetir mensualmente.
- **Salida**: presupuestos legibles sin depender del color.
- **Cierre**: el drill-down abre exactamente el conjunto que produjo la cifra; el estado se entiende con texto ampliado y sin percibir color.
- **Se ejecuta junto a**: S-08.3.

**Ejecutada junto a S-08.3** — el detalle completo de implementación, validación y riesgos vive en la ficha de S-08.3 en `docs/SESIONES_POTENCIACION_EASY_EXPENSES.md` (ambas sesiones se cerraron en un único commit). Resumen desde el ángulo visual: `BudgetCard` muestra gastado/límite/restante/ritmo/proyección siempre en texto (`Typography.P4`), nunca codificado solo en el ancho o color de la barra de progreso — los tres estados (`healthy`/`atRisk`/`exceeded`) usan `StatusBadge` con etiqueta+icono+tono, mismo mecanismo ya validado accesible en `BillCard`. "En riesgo" (`atRisk`) compara el gasto contra la **proyección** simple del selector S-08.2 (que ya extrapola el ritmo del periodo), no contra un porcentaje fijo del límite absoluto — coincide exactamente con la redacción de esta ficha. El drill-down verificado: tocar una tarjeta (total o de categoría) navega a Movimientos con `period`/`type`/`status`/`categoryId` fijados de forma que el conjunto mostrado coincide exactamente con la cifra `gastado` de la tarjeta (probado con test de regresión explícito, no solo revisión visual). Sin evidencia visual en dispositivo real en esta sesión (no se pidió explícitamente) — pendiente si se solicita antes de considerar la UI validada en pantalla real.

### U-09.1 — Inicio: jerarquía accionable 🎨 · `L` (ejecutada 2026-08-17, junto a S-09.2)
- **Nodos**: `18:2003`, `18:2136` — como referencia de **identidad**, no como contrato de datos.
- **Entrada**: reordenar según el anexo §8.2 — selector de espacio y periodo, `Saldo en cuentas` con acceso "Ver cuentas", resumen del mes (ingresos, gastos, neto, tasa de ahorro), obligaciones vencidas o próximas con acción, presupuestos en riesgo, meta prioritaria, movimientos recientes y máximo dos insights. El donut deja de ser el bloque dominante y puede sustituirse por cuatro métricas más una visual compacta; "Saldo disponible" se renombra a "Saldo en cuentas"; los recientes se alimentan en orden descendente mostrando cuenta/categoría; la alerta roja se reserva para vencido o error real y "vence pronto" usa warning; el FAB abre un action sheet accesible con "Registrar gasto", "Registrar ingreso" y "Transferir"; el scrim se mantiene consistente sin volver ilegible el contexto.
- **Salida**: Inicio pasa de resumen histórico a pantalla de decisión.
- **Cierre**: cada cifra indica espacio y periodo; cada tarjeta accionable navega con los filtros correctos; no se presenta información histórica como saldo bancario.
- **Se ejecuta junto a**: S-09.2.

**Ejecutada junto a S-09.2** — el detalle completo de implementación, validación y riesgos vive en la ficha de S-09.2 en `docs/SESIONES_POTENCIACION_EASY_EXPENSES.md` (ambas sesiones se cerraron en un único commit). Resumen desde el ángulo visual: el donut (`DonutChartHome`) queda retirado por completo de la pantalla nueva — sustituido por cuatro métricas en texto (Ingresos/Gastos/Neto/Tasa de ahorro) más una línea de delta con signo contra el mes anterior; "Saldo disponible" nunca existió como etiqueta en la pantalla nueva, nace directo como "Saldo en cuentas"; la alerta roja de obligaciones la sigue resolviendo `BillCard`/`StatusBadge` (ya construidos en U-06.2/S-06.3, sin cambios), reservada a `overdue`, con `due`/`scheduled` en warning — reutilizado tal cual, no reconstruido. El FAB (`FABButtom`) cambió su copy a la letra del anexo ("Registrar ingreso"/"Registrar gasto"/"Transferir"); sigue siendo el mismo `Modal` con `TouchableOpacity`s accesibles de antes (no se migró a `BottomSheet`), decisión explícita por alcance: ya funciona como action sheet accesible (roles/labels/foco), migrar su implementación interna no era necesario para cumplir el criterio de esta ficha. "Máximo dos insights" queda fuera, es S-09.3 (`Se ejecuta junto a` no lo incluye). "Meta prioritaria" queda fuera por dependencia real (`SavingsGoal` no existe, S-10.3), documentado en S-09.2 en vez de inventar un bloque vacío. Sin evidencia visual en dispositivo real en esta sesión (mismo patrón que U-08.1) — pendiente si se solicita, y además requeriría un usuario `CutoverFlag: schemaVersion 2` sembrado contra el emulador, que no existe todavía.

### U-09.2 — MetricCard, AttentionCard y empty state progresivo · `M` (ejecutada 2026-08-17, junto a S-09.4)
- **Entrada**: `MetricCard` (etiqueta, valor, delta y contexto de periodo, con drill-down opcional) y `AttentionCard` sustituyendo a `NotificationCard`, que hoy solo comunica urgencia roja y no define acción — el nuevo lleva tono, estado y CTA explícito; empty state progresivo del §8.2: bienvenida breve, CTA "Crear primera cuenta" y, una vez creada, "Registrar primer movimiento", **sin** mostrar gráficos con ceros ficticios; skeletons de Inicio con la forma aproximada del contenido y sin saltos fuertes de layout.
- **Salida**: un usuario nuevo sabe qué hacer primero.
- **Cierre**: con cero datos no aparece ningún gráfico ni cifra inventada.
- **Se ejecuta junto a**: S-09.4.

**Ejecutada junto a S-09.4** — el detalle completo de implementación, validación y riesgos vive en la ficha de S-09.4 en `docs/SESIONES_POTENCIACION_EASY_EXPENSES.md` (ambas sesiones se cerraron en un único commit). Resumen desde el ángulo visual: `MetricCard` ([src/components/MetricCard](../src/components/MetricCard/index.tsx)) reemplaza las filas sueltas de "Resumen del mes" en `HomeV2` — etiqueta, valor y delta opcional agrupados en un solo nodo accesible, sin gráfico ni donut. `AttentionCard` ([src/components/AttentionCard](../src/components/AttentionCard/index.tsx)) reemplaza el `Pressable` ad hoc que envolvía cada insight de S-09.3: tono (`positive`/`negative`/`warning`/`neutral`, mismo lenguaje de `StatusBadge`) + icono + CTA de texto explícito ("Ver movimientos"/"Ver obligaciones"), nunca una flecha muda. `NotificationCard` en sí no se retiró — su único uso real sigue comentado dentro de la pantalla v1 de Home, fuera del alcance de esta ficha. Empty state progresivo: además del ya existente "Crear primera cuenta" (sin cuentas), se añadió un segundo escalón — cuenta creada pero cero movimientos jamás **y** sin obligaciones **y** sin presupuestos en riesgo — que ofrece "Registrar primer movimiento" en vez de un "Resumen del mes" con Ingresos/Gastos/Neto en cero; si ya existen obligaciones o presupuestos configurados (aunque no haya transacciones todavía), esos sí son contenido real y el dashboard normal se muestra. Skeletons: sin cambio, S-09.2 ya los había construido con la forma aproximada del contenido.

### U-10.1 — Reportes: estructura y carga progresiva 🎨 · `L` (ejecutada 2026-08-18)
- **Nodo**: `18:2173`.
- **Entrada**: la pantalla actual mezcla resumen, cuatro periodos, gráfico radial, tarjetas de categoría, artículos y exportación. Reestructurar según el anexo §8.7: filtros persistentes arriba, resumen (ingreso, gasto, neto, tasa de ahorro), comparación contra periodo anterior, tendencia mensual **no apilada**, gasto por categoría con lista textual equivalente, fijo/recurrente contra variable, y presupuesto planeado contra real. Retirar "Presupuesto mensual" alimentado con ingresos, "Te podría interesar", el `Lorem ipsum` y el botón "Descargar reporte" mientras la exportación no exista; reducir la altura inicial cargando bloques progresivamente.
- **Salida**: reportes que responden preguntas en vez de ocupar pantalla.
- **Cierre**: funciona sin datos, con una sola categoría y con valores extremos; no se generan consejos financieros editoriales sin fuentes.
- **Se ejecuta junto a**: S-10.2.

**Ejecutada junto a S-10.2** — el detalle completo de implementación, validación y riesgos vive en la ficha de S-10.2 en `docs/SESIONES_POTENCIACION_EASY_EXPENSES.md` (ambas sesiones se cerraron en un único commit). Resumen desde el ángulo visual: `ReportsV2` reestructura la pantalla en el orden exacto del anexo §8.7 (resumen → tendencia → categoría → fijo/variable → presupuesto), con filtros persistentes arriba (por ahora solo "Periodo", ver recorte de alcance en la ficha de S-10.2). "Presupuesto mensual" con ingresos, "Te podría interesar", `Lorem ipsum` y "Descargar reporte" no existen en v2 — nunca se construyeron. `ReportTrendChart` (nuevo) resuelve "no apilada" con tres líneas independientes (Ingreso/Gasto/Neto) en vez de barras agrupadas. Cada gráfico lleva su alternativa textual equivalente (lista de tendencia mensual, lista de categorías) construida desde el mismo selector que alimenta el gráfico, así que no pueden divergir. Probado sin datos (cada bloque con su propio estado honesto), con una sola categoría (100% en `buildReportSummary.test.ts`) y con valores extremos (sin `NaN`/`Infinity`). Sin evidencia visual §12.3 nueva (capturas 360/430dp): no se hizo una prueba en vivo contra el emulador en esta sesión, a diferencia de S-09.4/U-09.2 — pendiente si se quiere cerrar antes del corte de release de ADR-0013.

### U-10.2 — AccessibleChart · `M`
- **Entrada**: componente de gráfico que recibe datos ya normalizados más un resumen textual equivalente, con título, periodo, leyenda y valores; drill-down al tocar una barra o categoría que abre Movimientos filtrados; labels de eje que no se recortan con texto ampliado; sin depender únicamente de verde/rojo.
- **Salida**: todo gráfico de la app tiene alternativa textual, requisito del §20 del plan principal.
- **Cierre**: el resumen textual y el gráfico usan **el mismo selector de datos**, de modo que no puedan divergir.

### U-10.3 — UI de metas 🎨 · `M` (ejecutada 2026-08-18, junto a S-10.3)
- **Entrada**: módulo ausente del Figma; manda el anexo §8.6. Lista de metas activas, pausadas y completadas; `GoalCard` con progreso, monto faltante y fecha objetivo; aportar se vincula a una transferencia o contribución auditable, nunca a un contador suelto; eliminar una meta no elimina dinero ni movimientos, y el copy debe dejarlo claro.
- **Salida**: metas que no duplican saldo visualmente.
- **Cierre**: la suma de aportes coincide con las transferencias reales a la cuenta vinculada.
- **Se ejecuta junto a**: S-10.3.

**Ejecutada junto a S-10.3** — el detalle completo de implementación, validación y riesgos vive en la ficha de S-10.3 en `docs/SESIONES_POTENCIACION_EASY_EXPENSES.md` (ambas sesiones se cerraron en un único commit). Resumen desde el ángulo visual: `GoalCard` ([src/components/GoalCard](../src/components/GoalCard/index.tsx)) muestra ícono/color propios de la meta, barra de progreso, "Aportado: X de Y", "Faltan: Z" (oculto si ya se completó) y fecha objetivo formateada, con `StatusBadge` cuando el estado no es `active` — mismo lenguaje visual que `BudgetCard`. `GoalsList` (segmento "Metas" nuevo en `PaymentsGate`) agrupa por Activas/Pausadas/Completadas; `CreateGoal` reutiliza el selector de ícono/color de `CreateCategory` (mismos 12 íconos orientados a ahorro y misma paleta de 8 colores, consistencia visual entre categorías y metas) y pone "Archivar"/"Eliminar" detrás de `ConfirmDialog` con copy explícito de que no se borran aportes ni movimientos (anexo §7.3: la confirmación nombra el elemento y explica la consecuencia). `GoalContributions` es el ledger de una meta con su formulario de aporte (transferencia con selector de cuenta de origen, o aporte manual cuando la meta no tiene cuenta vinculada), oculto/deshabilitado con mensaje explícito si la meta no está activa. La suma de aportes visible en el ledger coincide siempre con las transferencias reales porque `contributeToGoal` escribe ambos documentos en el mismo `writeBatch` (detalle en la ficha de S-10.3). Sin evidencia visual §12.3 en dispositivo real en esta sesión, mismo patrón que U-10.1 — pendiente si se solicita.

---

# Bloque 3 · Colaboración

### U-11.1 — Espacios: miembros e invitaciones 🎨 · `L`
- **Entrada**: módulo ausente del Figma; manda el anexo §8.9. Pantallas de selector de espacio (ampliando U-04.4), crear hogar, miembros y roles, invitar miembro, solicitudes/invitaciones, y transferir propiedad o salir.
- **Salida**: colaboración administrable sin recurrir a soporte.
- **Cierre**: cambiar rol o retirar a un miembro requiere confirmación nombrada; el flujo de invitación no expone correos de otros usuarios.
- **Se ejecuta junto a**: S-11.3.

### U-11.2 — UI por rol · `M`
- **Entrada**: `viewer` ve datos y filtros pero no FAB ni acciones de edición; `editor` no ve controles exclusivos del owner; el rol se muestra junto a cada miembro; los movimientos compartidos muestran autor o pagador cuando aporte contexto; **el espacio personal nunca aparece mezclado en listas del hogar**.
- **Salida**: la UI refleja los permisos que las reglas ya imponen — sin sustituirlas, porque la UI no es un límite de seguridad.
- **Cierre**: recorrido completo con cuenta `viewer` sin encontrar un control de escritura; ningún dato del espacio personal visible desde el hogar.
- **Se ejecuta junto a**: S-11.1 y S-11.4.

### U-12.1 — Splits y liquidaciones 🎨 · `L`
- **Entrada**: módulo ausente del Figma; manda el anexo §8.10. Solo dentro de espacios `group`, sin mezclar el balance "quién debe a quién" con el presupuesto familiar; crear gasto compartido con pagador, monto, participantes y reparto; modos partes iguales o montos exactos; **validación de suma restante en tiempo real** mientras se edita; resumen por persona y sugerencias de liquidación; liquidar crea un registro y no altera el gasto original.
- **Salida**: repartos que el usuario entiende mientras los escribe.
- **Cierre**: el formulario impide guardar mientras la suma no cierre, mostrando cuánto falta o sobra.
- **Se ejecuta junto a**: S-12.2 y S-12.3.

---

# Bloque 4 · Publicación

### U-13.1 — Decisión de tema definitiva · `L`
- **Entrada**: resolver el bloqueador del anexo §5.1 — o se implementa un **light mode completo** con tokens semánticos, o se fuerza dark de forma explícita. Está prohibido publicar con `userInterfaceStyle: automatic` mientras solo exista paleta dark, y está prohibido un light mode parcial por inversión automática de colores.
- **Salida**: la app se ve como se diseñó en cualquier configuración del sistema.
- **Cierre**: con el sistema en claro y en oscuro, la app se ve correcta en ambos. Si se eligió forzar dark, `app.config.ts` lo refleja y la decisión queda en una ADR.
- **Nota**: si se opta por light mode completo, esta sesión se parte en `U-13.1a` (tokens light y validación de contraste) y `U-13.1b` (barrido de pantallas).

### U-13.2 — Responsive y dispositivos · `M`
- **Entrada**: validar 320×568, 360×800, 390×844 y 430×932 según el anexo §9.1, más tablet si `supportsTablet` sigue activo; eliminar todo `width: 430`, posición absoluta de pantalla y altura derivada del mockup detectados en U-00.2, sustituyéndolos por ancho disponible, safe areas y un `maxWidth` razonable para formularios en tablet; verificar keyboard avoidance en todos los formularios, CTA siempre accesible sin cubrir el último campo, insets inferiores en sheets y navegación, y scroll al campo enfocado al abrir el teclado.
- **Salida**: la app deja de asumir el ancho del mockup.
- **Cierre**: capturas de los cuatro tamaños sin recortes ni solapamientos; o tablet probada, o `supportsTablet` desactivado.

### U-13.3 — Accesibilidad end-to-end · `L`
- **Entrada**: aplicar el anexo §9.3 sobre toda la app — targets de 48 dp, escalado de texto sin cortar montos, tabs ni cards, label y hint en FAB, menús, icono de ojo, orden, filtros y gráficos, orden de lectura igual a la jerarquía visual, estado seleccionado comunicado con `accessibilityState`, errores anunciados y asociados al campo, charts con resumen textual y navegación alternativa, y estado financiero expresado con texto o icono además del color. Probar VoiceOver y TalkBack en los flujos críticos.
- **Salida**: la app es utilizable con lector de pantalla y texto ampliado.
- **Cierre**: los nueve flujos del anexo §12.2 recorridos con lector de pantalla activo sin bloqueos.
- **Relación**: es el mismo barrido que S-13.5; ejecutar como una sola sesión conjunta y no duplicar el trabajo.

### U-13.4 — QA visual y evidencia · `M`
- **Entrada**: aplicar la matriz del anexo §12.3 a todas las pantallas tocadas — Android e iOS cuando el componente nativo difiera, 360 y 430 px, texto al 100 % y ampliado, con datos/vacío/loading/error, teclado abierto en formularios y offline en pantallas remotas; consolidar la evidencia del §12.4 por PR (nodo Figma de referencia, captura antes/después, desviaciones intencionales, estado de accesibilidad y tamaños probados, copys nuevos o corregidos, componentes nuevos y reemplazados); ejecutar los nueve flujos del §12.2.
- **Salida**: expediente visual completo para revisión de tiendas.
- **Cierre**: ninguna pantalla del inventario queda sin capturar en sus estados; ninguna desviación frente a Figma queda sin justificar.
- **Se ejecuta junto a**: S-13.7.

---

## 4. Contrato UI de las sesiones `S-` que tocan pantalla

Sesiones del track de dominio que **no** tienen sesión `U-` propia pero cuyo cierre incorpora requisitos del anexo.

| Sesión `S-` | Qué añade el anexo | Referencia |
| --- | --- | --- |
| S-00.3 | Los tests puros de Home y Reportes deben cubrir también el caso "sin datos" y "una sola categoría" | §8.7 |
| S-01.2 … S-01.6 | Smoke visual contra los snapshots de U-00.1 tras cada salto; no cambiar estilos salvo incompatibilidad | §11 |
| S-02.2 | Los estados de error de carga usan `ErrorState`/`OfflineBanner` de U-02.2, no texto suelto | §7.1 |
| S-02.5 | Los hotfixes de Home no rediseñan: corrigen dato y etiqueta; el rediseño es U-09.1 | §11 |
| S-03.2 | `permission-denied` se mapea a mensaje entendible, nunca a estado vacío | §11 |
| S-04.1 | `formatMoney` alimenta `AmountField`; el valor canónico nunca se pierde al formatear | §5.2, §6.2 |
| S-05.6 | Ids estables, `numberOfLines`/`ellipsizeMode` en vez de truncar por longitud | §5.2, §8.4 |
| S-06.5 | El feedback de "Marcar pagado" no es optimista: la UI cambia tras confirmar | §8.5 |
| S-08.2 | El estado `atRisk` que calcula el selector debe ser expresable en texto, no solo en color | §8.6 |
| S-09.1 | `buildDashboard` entrega también el resumen textual que consumirá `AccessibleChart` | §6.2 |
| S-11.1 | La UI por rol de U-11.2 no sustituye a las reglas: es capa de usabilidad | §8.9 |
| S-13.5 | Se fusiona con U-13.3; ejecutar una sola vez | §9.3 |

## 5. Cobertura del anexo

| § del anexo | Contenido | Dónde se ejecuta |
| --- | --- | --- |
| 1, 1.1 | Función y precedencia | §1 y §1.2 de este documento |
| 2, 2.1, 2.2 | Auditoría e inventario Figma | Ya ejecutado por el anexo; cierra la S-00.6 original |
| 2.3, 2.4 | Identidad y deuda | §2 de este documento, aplicable a toda sesión `U-` |
| 3 | Veredicto de UI/UX | Orden del track: fundamentos antes que pantallas |
| 4.1, 4.2 | Navegación y rutas | U-05.1, U-06.1 |
| 4.3 | Selector de espacio | U-04.4, ampliado en U-11.1 |
| 5.1 | Tema y color | U-04.1; decisión definitiva en U-13.1 |
| 5.2 | Tipografía | U-04.1 (`Typography` con arrays de estilos) |
| 5.3 | Espaciado, radios y superficies | U-04.1, U-04.2 |
| 5.4 | Iconografía | U-04.2 (48 dp), U-02.3 (catálogo en vez de emojis) |
| 5.5 | Movimiento | U-04.2 |
| 6.1 | Primitivas obligatorias | U-02.2 (estados), U-04.2 (layout/acción), U-04.3 (campos), U-06.3 (`ConfirmDialog`) |
| 6.2 | Componentes financieros | U-04.5, U-05.2, U-06.1, U-08.1, U-09.2, U-10.2, U-10.3 |
| 6.3 | Estados por componente | Criterio de cierre de U-04.2 y U-04.3 |
| 6.4 | Deuda en componentes actuales | Inventariada en U-00.2; migrada por módulo, sin reescritura masiva |
| 7.1 | Carga, vacío, error y offline | U-02.2 |
| 7.2 | Formularios | U-05.3, replicado en U-06.2, U-08.1, U-12.1 |
| 7.3 | Acciones destructivas | U-06.3 |
| 8.1 | Autenticación | U-02.1 |
| 8.2 | Inicio | U-09.1, U-09.2 |
| 8.3 | Cuentas | U-04.5 |
| 8.4 | Movimientos | U-05.2, U-05.3, U-05.4, U-05.5 |
| 8.5 | Obligaciones | U-06.1, U-06.2, U-07.1 |
| 8.6 | Presupuestos y metas | U-08.1, U-10.3 |
| 8.7 | Reportes | U-10.1, U-10.2 |
| 8.8 | Configuración y categorías | U-02.3 |
| 8.9 | Espacios familiares | U-11.1, U-11.2 |
| 8.10 | Gastos entre amigos | U-12.1 |
| 9.1, 9.2 | Tamaños, teclado y safe areas | U-13.2, con `ScreenScaffold` desde U-04.2 |
| 9.3 | Accesibilidad | U-13.3, con criterios por sesión desde U-04.2 |
| 10 | Arquitectura UI en React Native | U-04.1 (theme), U-04.2/U-04.3 (`shared/components`), y `features/*/ui` por módulo |
| 11 | Integración con los PR | §3 y §4 de este documento |
| 12.1, 12.2, 12.3, 12.4 | Pruebas y QA visual | U-00.1 (baseline), U-13.4 (matriz y evidencia) |
| 13 | Terminado para UI | §6 de este documento |
| 14 | Fuera de alcance | Respetado: ninguna sesión rediseña marca, crea light parcial ni añade gráficos sin pregunta |
| 15, 16 | Checklist y prompt | §2 de `SESIONES_POTENCIACION_EASY_EXPENSES.md` (reglas de sesión) |
| 17 | Decisión final | Recogida en §1.2 |

## 6. Criterio de cierre adicional para sesiones `U-`

Además de la barra de validación general (`tsc`, lint, tests, `expo export`), toda sesión que toque pantalla debe cumplir **los once criterios del anexo §13** ("Criterios globales de terminado para UI") y adjuntar la evidencia del **anexo §12.4**. No se reproducen aquí para que no puedan divergir: se leen del anexo en cada cierre.

Esto aplica igual a las sesiones `S-` que toquen pantalla, no solo a las `U-`.

## 7. Arranque del track UI

1. **U-00.1** — baseline visual, junto a S-00.3. Es lo que protege todo lo demás.
2. **U-00.2** — auditoría de deuda visual en código; produce el backlog de U-04.1 y U-13.2.
3. Con PR-02: **U-02.1**, **U-02.2**, **U-02.3**, intercaladas con S-02.2 a S-02.4.
4. Con PR-04: **U-04.1** primero y sin excepciones. Ninguna pantalla nueva antes de que existan los tokens.

---

Documento generado por el asistente. Deriva de `ANEXO_UI_UX_EASY_EXPENSES_DEV.md` v1.0 y complementa a `SESIONES_POTENCIACION_EASY_EXPENSES.md`. Última actualización: 2026-08-11 (U-00.1 ejecutada de forma parcial junto con S-00.3 — Home y Reports quedan bloqueados, ver ficha; U-00.2 ejecutada, auditoría sin cambios de código; S-00.4 — CI — ejecutada en el documento de sesiones de dominio, sin sesión UI propia; U-02.2 ejecutada junto a S-02.2 — EmptyState/ErrorState/OfflineBanner/Skeleton nuevos, los 5 estados forzados en Transacciones con evidencia de dispositivo real a 360/430dp y texto ampliado. Siguientes sesiones del track UI: U-02.1 junto a S-02.3, y U-02.3 junto a S-02.4 — ambas pendientes).
