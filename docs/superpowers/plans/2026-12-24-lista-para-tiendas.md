# Platario lista para tiendas · Plan

**Meta:** dejar lista la versión de Android que irá a la prueba cerrada de Google Play, con los cinco arreglos aprobados el 24 de diciembre de 2026 y el material de la ficha preparado.

**Cómo se trabaja:** varios agentes implementan a la vez, cada uno con sus propios archivos. La coordinación decide, revisa cada diff, hace los commits y pasa las comprobaciones completas. Ningún agente publica, despliega ni instala.

## Decisiones

| Tema | Decisión |
| --- | --- |
| Plataforma | Solo Android. iOS queda fuera: no hay cuenta de Apple ni se ha probado el arranque. |
| Pantallas nuevas | Primero boceto HTML aprobado. Lo que no cambia pantallas se implementa ya. |
| Historial en el teléfono | No se implementa: el responsable pidió dejarlo pendiente. Incluye el cambio de `updatedAt`, que su diseño pide antes de la primera versión pública. |
| Dejar de repetir | No se usa `active: false`. Se quita la repetición y las cuotas futuras pasan a `skipped`. Lo pagado no se toca. |
| Deshacer un aporte | Se borra el aporte y, en la misma operación, se anula su transferencia. Anular la transferencia desde Movimientos hace lo mismo. |
| Nota y comercio | Vaciar el campo lo borra. `null` significa «borrar»; ausente, «no cambiar». |
| Presupuestos | Se quita «Repetir mensualmente», que nunca hizo nada. El campo sigue en el modelo y en las reglas. |
| Copias de Android | `allowBackup: false`. Los datos están en el servidor, y así la sesión y los borradores no van a la copia de Google. |
| Permisos | El AAB no pide `SYSTEM_ALERT_WINDOW` ni almacenamiento. |
| Compilación de producción | Se detiene si faltan variables o si alguna es de pruebas. |
| Reducción de código (R8) | No en esta versión: ahorra tamaño, pero puede romper módulos nativos y no se ha probado. |

## Ola 1 · Sin pantallas nuevas

| # | Encargo | Archivos propios |
| --- | --- | --- |
| 1 | Borrar nota y comercio; deshacer un aporte (datos y reglas) | `firestore.rules`, `test/firestore-rules/`, `transactionsRepository`, `billsRepository`, `goalContributionsRepository`, `goalInvariants`, `features/goals/`, `CreateTransactionV2`, ADR-0014 |
| 2 | Omitir un pago y dejar de repetir (datos y servidor) | `functions/householdBills*`, `householdBillsRepository`, `billOccurrencesRepository`, `features/bills/`, `features/recurrence/` |
| 3 | Presupuestos sin interruptor; permiso y toque de los recordatorios | `CreateBudget`, `budgetsRepository`, `features/notifications/`, `CreateBillV2`, `layout/` |
| 4 | Compilación de producción y lista de salida | `app.config.ts`, `eas.json`, `plugins/`, `docs/ENTORNOS.md`, `docs/qa/2026-12-24-lista-de-salida.md` |
| 5 | Ficha de Play, declaraciones, política y términos | `docs/tienda/`, `web/account-deletion/privacidad.html`, `terminos.html`, `web/*.test.mjs` |
| 6 | Icono y gráfico de la ficha | `docs/tienda/graficos/` |
| 7 | Auditorías de solo lectura: seguridad y privacidad; fallos en uso real; textos y accesibilidad | ninguno |

## Ola 2 · Tras aprobar el boceto

Omitir y dejar de repetir, bienvenida, deshacer aporte, Plan abierto en Pagos, Inicio sin avisos duplicados, invitación con elección de permiso y pantalla para un fallo inesperado.

## Cierre

`typecheck`, `lint:ci`, `test:ci`, `test:rules`, pruebas de Functions, `test:web`, recorrido en el emulador, capturas para la ficha y commits locales. Subir la rama, desplegar en staging (reglas, funciones, app) e instalar en el S23 requieren autorización.
