# Transferencia de propiedad y salida de Hogar

> **Para agentes:** ejecutar con `superpowers:executing-plans` y TDD.

**Objetivo:** permitir que el propietario confirme la transferencia al miembro activo más antiguo y que después pueda salir sin borrar el historial.

**Arquitectura:** un callable autenticado de Firebase lee las membresías autoritativas y ejecuta la transferencia o la salida en una transacción de Firestore. Configuración muestra el sucesor y envía su ID como parte de la confirmación. El servidor rechaza una confirmación desactualizada.

**Stack:** Firebase Functions, Admin SDK, Firestore, TypeScript, React Native y React Query.

**Especificación:** [PR-11](../../PLAN_POTENCIACION_EASY_EXPENSES_DEV.md#pr-11-espacios-familiares), [ADR-0005](../../adr/0005-space-tipos-roles-y-moneda-base.md).

## Restricciones y casos de revisión

- Solo Hogar. La confirmación es del propietario actual; el sucesor no tiene que aceptar.
- Antigüedad por `joinedAt`; si hay empate, ordenar por ID de documento. Una confirmación anterior no permite transferir a otro candidato.
- Tras la transferencia, el anterior propietario queda como editor hasta que elija salir. El propietario actual no puede abandonar el Hogar sin transferir. Un Hogar sin otros miembros requiere el flujo de cierre por separado.
- Si cambia la membresía durante el flujo, las escrituras quedan protegidas por la transacción. Los movimientos y demás datos históricos no se escriben.
- Si la salida se confirma mientras el Hogar está activo, cambiar a Personal y retirar de caché los datos del Hogar. Mantener la selección si el usuario ya cambió de espacio.
- Si se pierde la respuesta de salida, consultar su `spaceRef` en servidor antes de retirar el acceso local. Una referencia antigua de caché no debe reactivar un Hogar abandonado en la misma sesión. La futura aceptación de invitaciones deberá actualizar ese estado al confirmar un nuevo ingreso.
- Usar solo el emulador con datos sintéticos para comprobaciones de extremo a extremo.
- La creación inicial de `members` y `spaceRefs` desde el cliente requiere que el espacio propio se cree en la misma operación. Antes de habilitar colaboración real, revisar si existen membresías iniciales huérfanas creadas con reglas anteriores; el cambio no repara datos históricos.

## Tareas

- [x] Probar con Firestore emulado el contrato de `manageHousehold(db, uid, input)`: `preview` propone al sucesor, `transfer` comprueba `successorUid` y `leave` rechaza al propietario vigente. Cubrir cambio de candidato, empate, reintento concurrente, fallos de autorización e historial intacto.
- [x] Implementar la transacción y exponer el contrato local desde `functions/index.js` usando el callable `manageHouseholdMembership`. Configurar el emulador de Functions.
- [x] Probar que Configuración muestra la acción solo en Hogar, pide confirmación con el nombre del sucesor y actualiza el candidato si el servidor devuelve uno distinto.
- [x] Integrar `HouseholdMembershipActions` y el repositorio de callable con `useActiveSpace` y las claves React Query existentes.
- [x] Ejecutar pruebas focales, TypeScript, lint y suite general. Revisar el delta antes de recomendar un commit temático. La suite general conserva los 49 fallos en 17 suites observados antes del cambio.

## Prueba local

Con Node.js 22, JDK 21 y las dependencias de la raíz instaladas:

```sh
npm ci --prefix functions
npx firebase emulators:exec --only auth,firestore,functions --project demo-easy-expenses-household "npm --prefix functions test"
```

Para probar la pantalla, inicia los tres emuladores con ese mismo proyecto sintético, configura la app según [Entornos](../../ENTORNOS.md#5-firebase-emulator-suite-s-031) y usa un Hogar sintético con membresías e índices en ambos lados. La acción está en **Configuración → Tu espacio** al seleccionar ese Hogar.
