# ADR-0013: El release real de v2 (build con código PR-04 en adelante, distribuido a los 13 usuarios que deben re-registrarse) se corta después de cerrar PR-10 completo

- **Estado**: aceptada
- **Fecha**: 2026-08-17
- **Sesión**: continuación de S-05.8b/ADR-0012, decidida fuera de una sesión numerada

## Contexto

S-05.8b (2026-08-14) dejó anotado como riesgo #1: "La app real instalada sigue
siendo pre-PR-04: activar el flag no tiene ningún efecto observable para el
usuario todavía... El efecto real llega cuando exista un build/release con el
código de PR-04 en adelante" — sin fecha ni sesión asignada (línea de cierre de
esa misma ficha: "El release real de la app v2... queda como trabajo de
producto pendiente, no como una sesión numerada todavía").

ADR-0012 (mismo día) ya resolvió que los 13 usuarios internos restantes se
re-registran sin migración de datos al recibir ese release. Falta decidir
**cuándo** cortarlo.

Estado real del roadmap al momento de esta decisión (S-09.3 recién cerrada):

- **Bloque 1** (PR-04 a PR-07: cuentas, transacciones, obligaciones,
  recurrencias/notificaciones) — completo.
- **Bloque 2** (PR-08 Presupuestos completo; PR-09 Home con S-09.1/S-09.2/S-09.3
  cerradas, falta S-09.4; PR-10 Reportes y metas sin empezar).
- **Bloque 3** (PR-11 Espacios familiares, PR-12 Gastos entre amigos) — el
  propio plan dice "no iniciar hasta que el Bloque 2 esté estable"; son
  funciones de colaboración que los usuarios actuales no usan hoy en v1.
- **Bloque 4** (PR-13 Preparación de tiendas) — checklist de publicación en
  Play Store/App Store (eliminación de cuenta, legal/privacidad,
  accesibilidad y rendimiento transversales, E2E, builds firmados). Pensado
  para revisión de tienda, no es un requisito para un release interno a 13
  personas ya conocidas.

**Hallazgo verificado en el código al analizar esta decisión** (no documentado
hasta ahora): a diferencia de Movimientos/Plan/Inicio (`TransactionsGate`,
`PaymentsGate`, `HomeGate`), **`Reportes` no tiene ningún split v1/v2** —
`src/screens/Reports/index.tsx` sigue siendo un único componente que lee del
store legado de Zustand (`useStore`) sin importar el `cutoverFlag` del
usuario. Ninguna ficha de S-10.1/S-10.2 menciona construir un `ReportsGate`.
Esto importa por dos motivos:

1. Si S-10.2 reescribe `Reports/index.tsx` en el sitio (como si fuera un
   rediseño normal), rompería la pantalla para los usuarios v1 reales de
   **hoy mismo** (14 usuarios, solo 1 migrado) — mismo riesgo que ADR-0010 ya
   evitó para el formulario de transacciones, pero que a Reportes nunca se le
   aplicó porque nunca tuvo un v1/v2 real distinto hasta ahora.
2. Sin un `ReportsGate`, ni siquiera el release real de esta ADR alcanzaría
   paridad funcional completa en Reportes — quedaría como la única pestaña
   sin su versión v2 visible para los usuarios recién re-registrados.

## Decisión

El release real (build con el código de PR-04 en adelante, entregado a los 13
usuarios para que se re-registren per ADR-0012) se corta **después de cerrar
PR-10 completo** (S-10.1 a S-10.4, o hasta donde el propio PR-10 decida
recortar S-10.4 si "el modelo aún se mueve", según su propia ficha).

No se corta antes (fin de PR-09) porque Reportes seguiría siendo v1 o quedaría
vacío/roto para un usuario recién re-registrado sin datos legado que mostrar.
No se pospone hasta el final de Bloque 4 (S-13.5/S-13.6): ese nivel de rigor
(accesibilidad y rendimiento transversales) está diseñado para pasar revisión
de tienda, no es un requisito para un release interno a usuarios ya conocidos
que hoy toleran una app v1 con bugs documentados.

**Se añade explícitamente al alcance de PR-10** (S-10.1 o S-10.2, la que
construya la primera pantalla de Reportes v2 real): crear `ReportsGate.tsx`
siguiendo el mismo patrón que `HomeGate`/`TransactionsGate`/`PaymentsGate`, y
registrarlo en `bottomTab/index.tsx` en el lugar de la importación directa de
`Reports`. `Reports` (v1) queda intacto para quien no tenga
`cutoverFlag.schemaVersion === 2`, exactamente como ya rige para las otras
tres pestañas.

## Consecuencias

- PR-10 gana una responsabilidad no escrita en su ficha original: construir
  el `ReportsGate` que faltaba, no solo el rediseño visual de Reportes.
  Documentado aquí para que S-10.1/S-10.2 no lo pasen por alto.
- El corte de release en sí (empaquetar el build, distribuirlo a los 13
  usuarios, y el soporte del re-registro de cada uno) sigue sin ser una
  sesión numerada del plan — esta ADR fija el **momento** ("después de
  PR-10"), no crea todavía la ficha de ejecución. Cuando llegue ese punto,
  esa ficha debe cubrir: qué build (`eas build`/APK directo), cómo se
  distribuye a personas conocidas sin pasar por una tienda, y qué mensaje
  reciben sobre el re-registro (ADR-0012).
- El paso 8 de §12.3 ("cambiar lectura principal a v2") queda, en la
  práctica, condicionado también a este corte: no tiene sentido evaluarlo
  antes de que exista un release real que los usuarios puedan instalar.

## Alternativas consideradas

- **Cortar al cerrar solo PR-09 (S-09.4)**. Descartado: Reportes quedaría
  visiblemente roto o vacío para el primer usuario que se re-registre, sin
  ninguna pantalla v2 real detrás — una regresión evidente frente al v1 que
  hoy usan.
- **Esperar al barrido de calidad de Bloque 4 (S-13.5/S-13.6) o incluso a la
  publicación en tiendas (PR-13 completo)**. Descartado: ese nivel de rigor
  (accesibilidad/rendimiento transversal, checklist de revisión de Play
  Store/App Store) resuelve un problema distinto (pasar revisión de una
  tienda pública) al de este release, que es interno y a personas ya
  conocidas — exigirlo aquí retrasaría el cutover sin necesidad real.
