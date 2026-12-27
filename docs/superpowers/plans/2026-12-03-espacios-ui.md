# Espacios · Implementación

**Diseño:** [Espacios](../specs/2026-12-03-espacios-ui-design.md).

- [x] Registrar `Spaces` y `HouseholdDetail` en la navegación. Probar que se abre el ID elegido sin alterar el espacio activo y que la pantalla bloquea acceso cuando deja de ser miembro.
- [x] Reutilizar las operaciones de `HouseholdMembers`, `JoinHousehold` y `HouseholdMembershipActions`. Agrupar miembros, separar creación y gestión de invitaciones, y confirmar cambios de rol y retiro desde la fila. Probar el camino de creación, compartir, revocar y los permisos Editor/Lector.
- [x] Ejecutar Jest (1.390 pruebas en 179 suites), TypeScript, ESLint y `git diff --check`.
- [ ] Revisar el flujo visual en el S23 con la copia de prueba.
