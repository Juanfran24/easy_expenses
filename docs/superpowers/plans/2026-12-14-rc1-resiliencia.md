# RC1 Resilience Implementation Plan

> Ejecución local con `executing-plans` y `test-driven-development`. No hacer commits, push ni instalar en el S23 sin autorización específica.

**Goal:** Corregir los hallazgos de presentación de la sesión 08 y verificar la candidata local.

**Architecture:** Reusar el pie de `SpaceScreen`, el menú existente y la zona de `useActiveSpace`. Mantener cada cambio dentro de su recorrido.

**Tech Stack:** React Native, Expo, Intl, Jest.

**Spec:** [Diseño aprobado](../specs/2026-12-14-rc1-resiliencia-design.md).

## Global Constraints

Conservar permisos, estado de sesión, persistencia y datos. Mantener cambios pos-RC0 en el worktree actual.

## Review Focus

- Pantalla normal conserva el botón flotante; lector no ocupa pie.
- A 320 dp/150 % la lista y **Registrar** ocupan regiones distintas.
- El aviso sigue explicando el error y el pie permite reintentar sin desplazar.
- Un movimiento cerca de medianoche conserva el día del espacio; cambios de espacio no exponen datos ajenos.

## Tasks

- [x] Historial: en `TransactionsListV2/index.test.tsx`, comprobar el pie de `SpaceScreen` con `Dimensions` a 320/150 %, el modo normal y el lector. En `TransactionsListV2/index.tsx`, usar el pie cuando `width / fontScale <= 240`; reutilizar `FABButtom` con modo `docked` para entrar en el flujo normal. Usar la altura del tab bar como espacio inferior en modo acoplado y lector; el modo flotante conserva su espacio anterior. En Android, tocar el centro del botón y verificar que abre el menú.
- [x] Recuperación: en `src/layout/index.test.tsx`, comprobar que **Reintentar** vive fuera de `ScrollView` y precede a las acciones secundarias. En `src/layout/index.tsx`, mover el botón al pie; el cálculo del logo continúa usando la altura real del área desplazable.
- [x] Zona horaria: en `TransactionDetailV2/index.test.tsx`, comprobar `2026-12-04T04:59:00Z` en `America/Bogota`. En `TransactionDetailV2/index.tsx`, usar `toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone })` para Fecha y confirmación de anulación.
- [x] Ejecutar Jest, TypeScript, ESLint y generar el APK local. La [sesión 09](../../qa/2026-12-12-road-to-prod-android.md#09--rc1--candidata-de-qa-en-emuladores) registra la cobertura y los pendientes.
