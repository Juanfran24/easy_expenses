# Afinación Android · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hacer perceptibles los permisos de Hogar y ofrecer un único cierre accesible en paneles compartidos.

**Architecture:** Ajustes locales de accesibilidad en React Native, sin modificar permisos, navegación ni estilos globales. Comprobar la composición en Android antes de decidir cambios de distribución.

**Tech Stack:** Expo, React Native, TypeScript, Jest.

**Spec:** [Road to Prod, sesión 03](../../qa/2026-12-12-road-to-prod-android.md). Se eligió auditar y afinar selectivamente frente a rediseñar: conservar Midnight Emerald, encabezados y formularios. Mostrar antes/después en Chrome con datos ficticios antes de aplicar cambios visuales significativos.

## Global Constraints

Android con datos sintéticos. S23 solo con autorización específica. Conservar saldos, historial, consultas y validaciones.

## Auditoría inicial de RC0

- [x] Tema: `colors.test.ts` compone la opacidad del texto secundario antes de medir. En `TransactionsListV2`, gasto sobre fondo base da 4,78:1; sobre tarjeta daría 3,40:1. Mantener el fondo actual. `BillCard` ya usa `negative` en oscuro (4,51:1 sobre tarjeta).
- [x] Controles: `IconButton` mide 48 × 48; `AppButton` tiene mínimo de 48 y comunica carga. `TransactionsListV2` permite separar título e importe en dos filas.
- [x] Estados: revisar en código carga y vacíos de Inicio y Pagos, desconexión en Reportes y errores de cuentas y categorías en ambos formularios. `ScreenScaffold` y `BottomSheet` comparten `KeyboardViewport`; la medición depende de Android.
- [x] Espacios: la etiqueta explícita del selector omite «Solo lectura» aunque aparece en pantalla. En paneles con título, fondo y botón declaran «Cerrar». Confirmar el recorrido real con TalkBack.

## Review Focus

1. Hogar de lectura: anunciar la restricción al enfocar el selector.
2. Transición: no anunciar el espacio previo.
3. Panel con título: evitar dos paradas para cerrar.
4. Panel sin título: mantener el cierre accesible.
5. Panel bloqueado: no anunciar cierre disponible.

### 1. Selector

- [x] En `src/features/spaces/ui/SpaceSwitcher/index.test.tsx`, verificar que la etiqueta de viewer termina en `, solo lectura`, la de editor no y durante carga es `Cargando espacio`.
- [x] Ejecutar Jest filtrando `SpaceSwitcher` y confirmar el fallo de viewer.
- [x] En `src/features/spaces/ui/SpaceSwitcher/index.tsx`, añadir el sufijo solo si `displayReady && isReadOnly` dentro de la etiqueta del botón.
- [x] Repetir la suite y verificar las tres variantes del selector.

### 2. Paneles

- [x] En `src/components/BottomSheet/index.test.tsx`, comprobar con y sin título y con `dismissible={false}`: uno, uno y cero cierres accesibles respectivamente.
- [x] Ejecutar Jest filtrando `BottomSheet` y confirmar el fallo de duplicación.
- [x] En `src/components/BottomSheet/index.tsx`, exponer el fondo al lector solo cuando `dismissible && !title`; conservar el toque exterior, la cabecera y Atrás.
- [x] Repetir la suite, `npm run typecheck` y `npm run lint:ci`.

### 3. Validación visual pendiente

- [x] En emulador a 320 y 390 dp, fuente normal y al 150 %, verificar Nuevo gasto en Personal y Hogar con teclado abierto: importe de nueve dígitos, error de monto cero y acción de guardado.
- [ ] Escuchar la locución de los cinco casos con TalkBack. Trasladado a la certificación Android previa a publicar.
- [x] Comparar en Chrome cualquier cambio significativo con la versión inicial antes de implementarlo. Registrar evidencias y pendientes en el Road to Prod.

### 4. Historial · [diseño aprobado](../specs/2026-12-12-historial-design.md)

- [x] Comparar en Chrome la captura de Android con Movs. e Historial. Elección: Historial en todos los tamaños.
- [x] En `src/navigation/index.test.tsx`, añadir `expect(routes(BottomTabStack())[1]).toMatchObject({ name: "Movimientos", component: TransactionsListV2, options: { tabBarLabel: "Historial", tabBarAccessibilityLabel: "Movimientos" } })`. Ejecutar Jest de navegación y confirmar que faltan las etiquetas.
- [x] En `src/navigation/bottomTab/index.tsx`, definir ambas etiquetas y distribuir el ancho disponible con `tabBarItemStyle` para dar más espacio a Historial y Reportes cuando sea necesario.
- [x] Jest: 1.432 pruebas en 185 suites. `npm run typecheck` y `npm run lint:ci` sin errores.
- [x] Android 15 con datos ficticios: 320/390 dp × 100/150 %. Verificar las cuatro palabras completas, pulsar Historial y comprobar destino, selección, regreso a Inicio y nombre accesible. Registrar por separado la escucha de TalkBack y la inspección visual.
