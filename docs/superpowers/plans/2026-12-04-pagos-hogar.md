# Pagos de Hogar Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans`; track steps with the checkboxes below.

**Goal:** Habilitar Pagos de Hogar solo cuando la unicidad de cuotas y gastos esté probada.

**Architecture:** Callable autenticada con transacciones de Firestore, reservas por obligación y día civil, y recibos de operación para reintentos. Personal conserva sus repositorios y no pasa por la callable.

**Tech Stack:** Firebase Functions, Firebase Admin, Firestore, TypeScript, React Query.

**Spec:** `docs/superpowers/specs/2026-12-04-pagos-hogar-design.md`

## Restricciones

- Preservar IDs, historial, cálculos y Personal; solo trabajar contra datos sintéticos.
- Mantener la interfaz bloqueada hasta verificar todas las rutas de escritura, las reglas y la concurrencia.
- Pedir autorización para el commit temático antes de pasar a Datos y privacidad.

## 1. Reservas y escrituras de Hogar

- [x] En `functions/householdBills.emulator.test.js`, competir dos operaciones sobre la misma cuota y comprobar ID, reserva y gasto persistidos. Cubrir reintento con respuesta perdida, edición obsoleta, cambio de día civil y duplicado preexistente.
- [x] Ejecutar las pruebas nuevas contra un proyecto `demo-*`; observar el fallo inicial.
- [x] Implementar `manageHouseholdBill(db, uid, data)` en `functions/householdBills.js`; invocarla desde `functions/index.js`. Usar acciones `create`, `edit`, `materialize`, `pay`, `undo` y `skip`. Identificar cada mutación interactiva con `requestId`; pagar y deshacer usan el vínculo y el estado vigentes.
- [x] Repetir las pruebas del emulador y la suite de Functions.

## 2. Reglas y aplicación

- [x] Añadir cobertura en `test/firestore-rules` para Hogar y conservación de Personal. Bloquear obligaciones, cuotas, reservas, recibos y gastos vinculados a cuotas desde clientes de Hogar.
- [x] En los hooks de `src/features/bills` y `src/screens/Payments`, enrutar todas las escrituras Hogar a la callable; mantener el flujo de Personal y la invalidación de React Query.
- [x] En la entrada a Plan y tras una edición, materializar con la regla vigente en servidor. Conservar recordatorios por dispositivo.
- [x] Conectar edición y pago de Propietario y Editor en el candidato. Probar rutas normales, lector y cambio de rol; publicar solo después de verificar el contrato de reglas, backend y cliente.

## 3. Cierre

- [x] Ejecutar pruebas completas de app, reglas y Functions, TypeScript, ESLint y revisión del diff. Informar QA física por plataforma.
- [ ] Presentar el commit temático de Pagos de Hogar para autorización y continuar con Datos y privacidad según el orden acordado.

### Evidencia

- App: 1.407 pruebas en 182 suites. TypeScript, ESLint y `git diff --check` sin errores.
- Emuladores de Auth, Functions y Firestore (`demo-easy-expenses-household`): 29 pruebas de Functions y 212 de reglas. Las pruebas de cuotas inspeccionan las reservas y los gastos persistidos; incluyen carreras de materialización, reanclaje, pago y reversión, y gastos históricos con vínculos incompletos.
- Android: bundle de Metro exportado; S23 no conectado. iOS: bundle de Metro exportado; sin instalación ni prueba física.
