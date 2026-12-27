# Skills de apoyo para el track UI: uso por sesión pendiente

Documento operativo derivado de [SESIONES_UI_EASY_EXPENSES_DEV.md](SESIONES_UI_EASY_EXPENSES_DEV.md).
No añade contenido normativo nuevo — la fuente de verdad visual sigue siendo
[ANEXO_UI_UX_EASY_EXPENSES_DEV.md](ANEXO_UI_UX_EASY_EXPENSES_DEV.md). Este documento solo indica,
para cada sesión `U-` **todavía no ejecutada**, qué consulta concreta lanzar contra dos skills de
Claude Code instaladas el 2026-08-15 y qué archivo leer en cada una — para no reinventar la
consulta cada vez que se retome una sesión.

## 1. Qué son y dónde viven

| Skill | Qué hace | Instalado en |
| --- | --- | --- |
| `ui-ux-pro-max` | Motor de búsqueda local (sin red) sobre ~200 patrones de producto, 50 estilos, 119 guías UX, catálogo de iconos, 25 tipos de gráfico y reglas por stack (incluye `react-native`, `web`=app nativa). | `.claude/skills/ui-ux-pro-max` (symlink a `.agents/skills/ui-ux-pro-max`) |
| `vercel-react-native-skills` | 34 reglas de buenas prácticas de React Native/Expo (listas, animación, navegación, patrones UI, estado, render), cada una con ejemplo incorrecto/correcto. | `.claude/skills/vercel-react-native-skills` (symlink a `.agents/skills/vercel-react-native-skills`) |

**Invocación de `ui-ux-pro-max`** (el `SKILL.md` de la skill asume una instalación de plugin vía
`${CLAUDE_PLUGIN_ROOT}`; como aquí se instaló como skill de proyecto, el path real desde la raíz
del repo es):

```bash
py -3 ".claude/skills/ui-ux-pro-max/scripts/search.py" "<query>" --domain <domain>
```

**Invocación de `vercel-react-native-skills`**: no tiene script, son archivos markdown — se leen
directamente los que se listan en la columna correspondiente de cada tabla (`rules/<archivo>.md`).

## 2. Precedencia — leer antes de aplicar cualquier resultado

1. El anexo y `SESIONES_UI_EASY_EXPENSES_DEV.md` mandan sobre cualquier resultado de skill.
2. `design-system/easy-expenses/MASTER.md` (generado y reconciliado el 2026-08-15, ver su §0)
   documenta qué partes de `ui-ux-pro-max` aplican a este proyecto y cuáles no (typography,
   patrón de landing, specs CSS). No repetir esa reconciliación aquí.
3. Ninguna consulta de skill autoriza introducir una segunda familia tipográfica, un segundo
   sistema de iconos, o colores fuera de `constants/colors.ts`/los tokens de U-04.1 cuando existan.
4. Si un resultado de `ui-ux-pro-max` es genérico/web (CSS, `cursor:pointer`, hover) y no tiene
   equivalente RN razonable, se descarta explícitamente en el cierre de la sesión — no se aplica
   "porque lo dijo la skill".

## 3. Mapa de sesiones pendientes → consultas

Agrupado por PR, mismo orden que `SESIONES_UI_EASY_EXPENSES_DEV.md`. La columna "Por qué" cita el
criterio de entrada/cierre real de la ficha, no una descripción genérica.

### PR-04 · Tokens, primitivas y Cuentas

| Sesión | `ui-ux-pro-max` | `vercel-react-native-skills` | Por qué |
| --- | --- | --- | --- |
| **U-04.1** — tokens semánticos | `"dark mode accessible pairs contrast" --domain color`; `"dark mode contrast financial data legibility" --domain ux` (ya ejecutada en esta pasada, ver §4) | `rules/ui-styling.md` | Cierre exige validar cada par de tokens en contraste — la skill da pares de referencia 4.5:1, pero los 13 tokens y sus hex ya están fijados por el anexo §5.1 + `constants/colors.ts` (ver `MASTER.md` §2 para el mapeo de arranque). No usar los hex que devuelva la skill. |
| **U-04.2** — primitivas layout/acción | `"touch target size icon button" --domain web` (ya ejecutada, ver §4 — resultado **Critical**: 44pt iOS/48dp Android vía `Platform.select`, nunca un número cruzado) | `rules/ui-pressable.md` (migrar `AppButton` de `TouchableOpacity`-like a `Pressable`), `rules/animation-gpu-properties.md` (el cierre ya prohíbe animar color con `useNativeDriver:true`; esta regla explica por qué — solo `transform`/`opacity` son GPU-safe), `rules/ui-safe-area-scroll.md` (`ScreenScaffold`) | El resultado de `--domain web` es literalmente el número que pide `IconButton` (48dp). Las reglas de Vercel cubren exactamente los tres componentes de esta ficha (`AppButton`→Pressable, `ScreenScaffold`→safe area, animación→GPU props). |
| **U-04.3** — primitivas de campo y bottom sheet | `"inline validation error clarity focus management" --domain ux`; `"decorative icon aria hidden" --domain icons` (ya ejecutada, ver §4 — cubre el ícono de mostrar/ocultar contraseña de `AppTextInput`, hallazgo ya documentado en U-00.2) | `rules/ui-measure-views.md` — **coincide exactamente con la deuda ya inventariada en U-00.2**: `AppComboBox`/`AppSelect` se posicionan con `measure()`/`measureInWindow()` en vez de `onLayout`; `rules/ui-native-modals.md`, `rules/ui-menus.md` (BottomSheet) | U-00.2 ya localizó línea por línea el problema que esta regla resuelve — no hace falta redescubrirlo, solo aplicar el patrón `onLayout`. |
| **U-04.4** — selector de espacio | `"bottom sheet navigation hierarchy" --domain ux` | `rules/ui-native-modals.md`, `rules/navigation-native-navigators.md` | El selector es un bottom sheet de navegación entre espacios; native modal + native navigator son los dos componentes reales. |
| **U-04.5** 🎨 — UI de Cuentas | `"finance accounts wallet list" --domain product`; `"card list layout" --stack react-native` | `rules/list-performance-virtualize.md`, `rules/ui-pressable.md`, `rules/design-system-compound-components.md` (`AccountCard` como componente compuesto reutilizable) | Primer módulo completo construido sobre tokens/primitivas — lista de cuentas debe nacer virtualizada, no como el `ScrollView` que U-05.2 tiene que corregir en Movimientos. |

### PR-05 · Movimientos

| Sesión | `ui-ux-pro-max` | `vercel-react-native-skills` | Por qué |
| --- | --- | --- | --- |
| **U-05.2** 🎨 — Lista de Movimientos | `"virtualized list performance mobile" --domain ux` | `rules/list-performance-virtualize.md` (FlashList), `rules/list-performance-item-memo.md`, `rules/list-performance-callbacks.md`, `rules/list-performance-inline-objects.md`, `rules/list-performance-images.md` | La ficha ES una migración de rendimiento de lista casi 1:1 con la categoría de mayor prioridad (`CRITICAL`) de `vercel-react-native-skills`. Cierre: "la lista deja de ser un `ScrollView` con filtros recalculados por render" — cada regla listada ataca una causa concreta de ese recálculo. |
| **U-05.3** 🎨 — Formulario de movimiento v2 | `"inline validation error clarity focus management" --domain ux`; `"sticky CTA keyboard avoiding" --domain ux` | `rules/ui-safe-area-scroll.md`, `rules/ui-scrollview-content-inset.md` | Cierre exige que el teclado nunca cubra el CTA/error — mismo problema que estas dos reglas resuelven para `ScrollView`+teclado. |
| **U-05.4** — Detalle de movimiento | `"confirmation destructive action" --domain ux` | `rules/ui-native-modals.md`, `rules/navigation-native-navigators.md` | Sheet/ruta de detalle con acciones (duplicar/editar/anular) — mismos componentes que U-04.4. |
| **U-05.5** 🎨 — Filtros en bottom sheet | `"filter chip search overflow" --domain ux` | `rules/ui-native-modals.md`, `rules/list-performance-virtualize.md` (búsqueda con &gt;12 opciones) | Mismo patrón de bottom sheet + necesita lista virtualizada cuando hay muchas categorías/cuentas, criterio explícito de la ficha. |

### PR-06 — ya cerrado (U-06.1 parcial, U-06.2, U-06.3 ejecutadas); sin pendientes en este bloque.

### Bloque 2 · Valor accionable

| Sesión | `ui-ux-pro-max` | `vercel-react-native-skills` | Por qué |
| --- | --- | --- | --- |
| **U-07.1** 🎨 — Permisos y recordatorios | `"permission request context contextual explanation" --domain ux` | `rules/ui-native-modals.md` (sheet explicativo antes del prompt de permiso) | Cierre: explicar el beneficio en contexto antes de pedir el permiso — patrón de UX, no de rendimiento; no hay regla de Vercel específica de notificaciones. |
| **U-08.1** 🎨 — UI de presupuestos | `"progress bar budget status text" --domain ux`; `"proportional percentage progress" --domain chart` | `rules/list-performance-virtualize.md` (lista de `BudgetCard` por categoría), `rules/ui-pressable.md` | Cierre exige que el progreso incluya texto, no solo color — la consulta de `chart` ya trae la nota de accesibilidad exacta ("nunca codificar categoría solo con color"). |
| **U-09.1** 🎨 — Inicio: jerarquía accionable | Reutilizar el `--design-system` ya persistido (`design-system/easy-expenses/MASTER.md`, estilo "Dark Mode OLED" validado); `"dashboard card hierarchy metric" --domain ux` | `rules/list-performance-virtualize.md` (movimientos recientes), `rules/ui-native-modals.md` (action sheet del FAB), `rules/animation-gesture-detector-press.md` (FAB) | Rediseño completo de Inicio — es la sesión donde más vale releer el `MASTER.md` reconciliado antes de tocar nada, ya que es la pantalla más "dashboard" de la app. |
| **U-09.2** — MetricCard, AttentionCard, empty state | `"skeleton loading empty state progressive" --domain ux` | `rules/design-system-compound-components.md`, `rules/rendering-no-falsy-and.md` | `AttentionCard` con tono/estado/CTA es un componente compuesto; el empty state progresivo debe evitar renders condicionales rotos (`condition && <X/>` con `0`/`""`), justo lo que cubre `rendering-no-falsy-and`. |
| **U-10.1** 🎨 — Reportes: estructura y carga progresiva | `"compare categories bar chart accessible" --domain chart` (ya ejecutada, ver §4 — trae el tipo de gráfico + el fallback de tabla que pide el cierre); `"trend line monthly not stacked" --domain chart` | `rules/list-performance-virtualize.md` (carga progresiva por bloques) | El resultado ya obtenido en esta pasada (§4) da literalmente la especificación de "gasto por categoría con lista textual equivalente" del cierre. |
| **U-10.2** — AccessibleChart | Reutilizar el resultado de `chart` de §4: patrón "tabla ordenable + resumen" y navegación por teclado/foco como base del contrato del componente | `rules/ui-measure-views.md` (zonas táctiles de drill-down con `onLayout`, no `measure()`) | Cierre: "el resumen textual y el gráfico usan el mismo selector de datos" — el resultado de chart ya trae ese principio ("keyboard: focus reveals hover values"), adaptar a foco/lector de pantalla RN. |
| **U-10.3** 🎨 — UI de metas | `"proportional percentage progress waffle" --domain chart` | `rules/list-performance-virtualize.md` | Progreso de meta = dato proporcional; la skill documenta cuándo NO usar waffle (más de 5 categorías) — aquí es una sola meta a la vez, aplica el patrón simple de barra+texto, no waffle. |

### Bloque 3 · Colaboración

| Sesión | `ui-ux-pro-max` | `vercel-react-native-skills` | Por qué |
| --- | --- | --- | --- |
| **U-11.1** 🎨 — Espacios: miembros e invitaciones | `"role permission invite flow" --domain ux` | `rules/ui-native-modals.md`, `rules/list-performance-virtualize.md` (lista de miembros) | Módulo ausente del Figma (manda el anexo §8.9) — la skill no tiene un patrón específico de "invitar miembro", solo UX genérica de permisos. |
| **U-11.2** — UI por rol | `"conditional rendering permission state" --domain ux` | `rules/rendering-no-falsy-and.md` (ocultar FAB/acciones de escritura para `viewer` sin el bug de renderizar `0`/`""`), `rules/react-state-minimize.md` | Cierre: "viewer no ve FAB ni acciones de edición" — es exactamente el patrón de render condicional por rol que `rendering-no-falsy-and` cubre. |
| **U-12.1** 🎨 — Splits y liquidaciones | `"real-time validation sum remaining" --domain ux` | `rules/react-state-minimize.md`, `rules/js-hoist-intl.md` (formateo de moneda repetido en cada fila de reparto) | Cierre exige validación de suma en tiempo real mientras se edita — `js-hoist-intl` evita recrear `Intl.NumberFormat` en cada render de fila, relevante porque el formulario recalcula en cada tecla. |

### Bloque 4 · Publicación

| Sesión | `ui-ux-pro-max` | `vercel-react-native-skills` | Por qué |
| --- | --- | --- | --- |
| **U-13.1** — Decisión de tema definitiva | Si se opta por light mode: re-ejecutar `--design-system` con un dial `--variance` bajo para un candidato de paleta clara, marcado explícitamente como propuesta a validar, no como decisión | — (no es un problema de RN, es de theming) | Bloqueador explícito: `userInterfaceStyle: automatic` prohibido mientras solo exista dark. |
| **U-13.2** — Responsive y dispositivos | `"mobile-first breakpoint consistency" --domain ux` | `rules/ui-safe-area-scroll.md`, `rules/ui-scrollview-content-inset.md`, `rules/ui-measure-views.md` | Elimina los `position:"absolute"`/offsets sueltos que U-00.2 ya catalogó archivo por línea — releer esa tabla antes de esta sesión, no solo la skill. |
| **U-13.3** — Accesibilidad end-to-end | Seguir literalmente el patrón que el propio `SKILL.md` de `ui-ux-pro-max` recomienda para accesibilidad: una consulta por resultado observable — `"error summary validation" --domain ux`, `"focus not obscured" --domain ux`, `"dragging movements" --domain ux`, `"accessible authentication" --domain ux` — nunca una consulta genérica de "accesibilidad" | Todas las `rules/ui-*.md`, más `rules/rendering-text-in-text-component.md` (texto fuera de `<Text>` no lo anuncia el lector de pantalla) | Es el barrido más grande del track UI (fusiona con S-13.5) — vale la pena una consulta por flujo del anexo §12.2, no una sola búsqueda amplia. |
| **U-13.4** — QA visual y evidencia | Usar el "Pre-Delivery Checklist" reconciliado de `design-system/easy-expenses/MASTER.md` §1 (la versión ya filtrada de ítems no aplicables a RN) como checklist base, complementado con la matriz real del anexo §12.3/§12.4 | — | No inventar un segundo checklist: el reconciliado ya existe. |

## 4. Consultas ya ejecutadas en esta pasada (2026-08-15)

Resultado completo en `design-system/easy-expenses/MASTER.md` §1 y §4. Resumen de las que quedaron
on-topic y reutilizables sin volver a correrlas:

- `--design-system "budget expense tracker dashboard mobile app UI"` → estilo "Dark Mode (OLED)"
  validado; resto de la salida (patrón, tipografía, CSS) descartado, ver `MASTER.md` §0.
- `"dark mode contrast financial data legibility" --domain ux` → contraste 4.5:1 mínimo, texto
  gris-sobre-gris como antipatrón.
- `"icon button accessible label touch target" --domain icons` → `accessibilityLabel` obligatorio
  en botones de solo ícono.
- `"accessibilityLabel touch safe-areas" --domain web` → target táctil 44pt iOS / 48dp Android
  (`Platform.select`), 8dp mínimo entre táctiles adyacentes, severidad **Critical**.
- `"accessible bar chart category breakdown" --domain chart` → bar chart para ≤15 categorías,
  nunca codificar solo por color, fallback de tabla ordenable + resumen.

## 5. Sobre `frontend-design` (plugin ya instalado, evaluado y descartado como driver visual)

El plugin `frontend-design@claude-plugins-official` ya estaba instalado antes de esta pasada. Se
evaluó explícitamente y **no se usa como guía de diseño visual** para este proyecto: su método
completo (brainstorm de paleta/tipografía/"elemento firma" desde cero, tomar un riesgo estético
deliberado, evitar los defaults genéricos de IA) asume un brief sin identidad previa. Easy Expenses
tiene lo contrario — un Figma auditado (2.154 nodos, 44 estilos de color), Sora fijado como única
familia tipográfica (cero migración pendiente, U-00.2) y una regla explícita de alcance ya citada
en la cobertura del anexo (§14): **"ninguna sesión rediseña marca"**. Aplicar el instinto de
"riesgo estético" de esta skill a cualquier sesión `U-` violaría esa regla directamente — no hay
marca que inventar, hay una que implementar fiel al anexo.

**Lo que sí aplica de esta skill**: su sección "More on writing in design" (voz activa, nombrar
controles como los ve el usuario no como los implementa el sistema, estados vacíos/error como
momentos de dirección y no de disculpa vaga, un elemento hace un solo trabajo) es disciplina de
copy, no de identidad visual, y varias sesiones pendientes escriben copy nuevo real:

| Sesión | Copy nuevo que escribe | Qué mirar de `frontend-design` |
| --- | --- | --- |
| U-04.3 | Textos de error/ayuda de cada campo | Error explica qué pasó y cómo arreglarlo, sin disculpas vagas |
| U-05.3 | Errores de formulario, confirmación al abandonar con cambios | Un botón mantiene el mismo verbo en todo el flujo (p. ej. "Guardar" → toast "Guardado") |
| U-07.1 | Explicación del permiso de notificaciones en contexto | Explicar qué gana el usuario, en su vocabulario, no el del sistema |
| U-09.2 | Empty state progresivo ("bienvenida breve" + CTA) | Un vacío es invitación a actuar, no relleno |
| U-10.1 | Retirar `Lorem ipsum` y "Te podría interesar" | Nunca generar consejo financiero editorial sin fuente — ya es criterio de cierre propio, esta skill lo refuerza |
| U-10.3 | Copy de "aportar a una meta" ≠ eliminar dinero | Ser específico gana siempre a ser ingenioso |
| U-11.1 | Flujo de invitación a miembro | Nombrar acciones por lo que el usuario controla (invitar, no "generar token") |
| U-12.1 | Copy de reparto/liquidación | Mismo verbo del botón en la confirmación resultante |

Su checklist de restraint/quality-floor (responsive, foco de teclado visible, `reduced-motion`
respetado) no aporta nada nuevo sobre lo que U-13.2/U-13.3 ya exigen — se ignora como duplicado,
no se cita aparte.

## 6. Regla operativa

Al iniciar cualquier sesión `U-` de las listadas arriba, leer primero su fila en esta tabla y la
sección correspondiente del anexo — no relanzar una consulta ya cubierta en §4, y no aceptar un
resultado de `ui-ux-pro-max` que no tenga equivalente React Native razonable (ver §2.4).
