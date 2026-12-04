# Plan de implementación: experiencia v2 y Hogar

> **Para agentes:** ejecutar con `superpowers:executing-plans` y TDD.

**Objetivo:** eliminar el fallback visual a v1 y probar el rediseño integrado con Hogar.

**Arquitectura:** el arranque autenticado decide si el espacio está listo. La navegación monta las pantallas v2 directas y cada pantalla gestiona su cabecera. El observador de membresía conserva prioridad ante una denegación.

**Stack:** React Native, Expo, React Navigation, React Query, Firebase.

**Especificación:** [Integración de la experiencia v2](../specs/2026-12-02-integracion-v2-design.md).

## Restricciones

- Preservar el árbol original, el arreglo de CI y el comportamiento probado de Hogar. No copiar cambios de recurrencia/pagos ni activar pagos de Hogar.
- La UI v1 queda fuera del grafo de navegación; sus datos y las herramientas de migración se conservan.
- Pruebas con Firebase local. La prueba física queda a cargo del usuario.

## Task 1: arranque y navegación solo v2

- [ ] Ejecutar contra el candidato antiguo las pruebas locales de rutas y ampliar `src/navigation/index.test.tsx` para exigir una sola cabecera en `Home` y `Configuration`. Ejecutar las pruebas de `AuthProvider` y `RootLayout` del diseño local: carga, reintento, marcador v1 explícito y cuenta sin marcador.
- [ ] Integrar `src/navigation/{index,bottomTab/index,auth/index}.tsx`, `src/context/AuthContext/`, `src/layout/` y su presentación de arranque. En `PreparedWorkspace`, usar `useActiveHouseholdAccess(user)` aun si la lista pierde el Hogar activo; si se bloquea, desmontar la navegación y ofrecer reintento. No eliminar los tests de baja y restauración de permisos.
- [ ] Verificar rutas, arranque, aislamiento de sesiones y regresión de baja con el detalle abierto.

## Task 2: pantallas y componentes del rediseño

- [ ] Integrar autenticación, `HomeV2`, `AccountTransfer`, `PlanWorkspace`, sus componentes presentacionales y las dependencias de UI necesarias. Mantener la reconciliación de Reportes y la gestión de Hogar de Configuración. Mantener las comprobaciones de rol en el detalle de movimientos al integrar su rediseño.
- [ ] Verificar Plan con Personal y Hogar: las pantallas comparten diseño; las acciones de pago y materialización de cuotas de Hogar permanecen deshabilitadas. No introducir el cambio de integridad ni modificar reglas como parte del rediseño.
- [ ] Ejecutar TypeScript, ESLint, Jest completo, reglas y Functions en emuladores; preparar APK ARM64 separado con Firebase local. Ejecutar el lanzador sin instalar, y dejar el uso del S23 a cargo del usuario.

## Correcciones de la primera prueba en S23

- [ ] En `PaymentsGate.test.tsx`, exigir el fondo de Plan tras abrir cualquiera de sus tres secciones como Personal o Lector de Hogar. Corregir `PaymentsGate.tsx` y las superficies de las listas para que el fondo no se interrumpa bajo el selector de espacio.
- [ ] Verificar que los formularios de Plan usan `PlanningForm` y mantienen Atrás, validación y restricciones de Hogar. Adaptar la presentación de `CreateBillV2`; conservar sus escritores y los otros formularios compartidos.
- [ ] Llevar la presentación v2 al detalle de movimiento. Conservar los tests de cambio de rol y baja con el diálogo abierto y comprobar también la cabecera.
- [ ] Ejecutar TypeScript, ESLint y Jest completo. Reconstruir el APK aislado y verificar el lanzador sin instalar.

## Segunda prueba en S23: Cuentas y acción de Plan

- [ ] Confirmar en Firebase local que invitado y propietario leen las mismas cuentas, movimientos y documentos de Plan en Hogar QA.
- [ ] En las tres listas de Plan, sustituir el botón del encabezado por «+ Añadir al plan» debajo a la derecha, a la altura de «Registrar». Conservar el periodo de alta de presupuesto y limitar las acciones según espacio y rol.
- [ ] Aplicar la presentación v2 al selector de espacio, lista de Cuentas, detalle y formulario. Comprobar que Lector conserva saldo e historial y no puede dar de alta, editar ni archivar.
- [ ] Validar la suite y preparar un nuevo APK ARM64 de prueba, sin instalarlo.
