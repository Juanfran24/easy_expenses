# ADR-0012: Los 13 usuarios internos restantes se re-registran en v2; no hay migración automática al abrir la app

- **Estado**: aceptada
- **Fecha**: 2026-08-17
- **Sesión**: continuación de S-05.8b, decidida fuera de una sesión numerada

## Contexto

S-05.8b (ejecutada 2026-08-14) desplegó `firestore.rules` v2 a producción y migró a
**un** usuario interno (dry-run real: 14 usuarios, 68 transacciones, 21 pagos, 9
categorías, 3 categorías sin resolver, 53 pendientes de revisión). Esa misma
ficha dejó anotado explícitamente el riesgo sin resolver (línea "Riesgos y
pendientes" #2): "Si la intención real termina siendo 'migrar automáticamente al
abrir la app' en vez de 'cada quien se re-registra', eso es una pieza de
producto que no existe todavía (ni siquiera diseñada) — no asumir que S-05.8b
la cubre."

Los 13 usuarios reales restantes siguen sin `cutoverFlag` activado, con sus
`Payment`/`Transaction`/categorías v1 sin migrar (S-06.2/S-05.3 solo migraron
al usuario ya migrado). El plan §12.3 (paso 7, "Migrar resto de usuarios
internos") no especifica el mecanismo.

Consultado explícitamente con el usuario del proyecto (mismo patrón que
ADR-0007/0008/0009/0010): confirma la opción "cada quien se re-registra" en vez
de construir una migración automática al primer login post-release.

## Decisión

Los 13 usuarios internos restantes **no** reciben una migración de datos
automática ni asistida por script. Cuando exista el release real con el código
de PR-04 en adelante (ver riesgo #1 de S-05.8b: hoy no tiene ningún efecto
observable), cada uno se registra de nuevo como si fuera un usuario nuevo de
v2 — sin ningún flujo especial de "importar mis datos anteriores".

No se construye ninguna pieza de producto para esto: ni pantalla de
migración, ni ejecución masiva de los scripts de `scripts/migration/` contra
el resto de usuarios, ni lectura híbrida v1/v2 para un mismo usuario.

## Consecuencias

- El historial financiero v1 de esos 13 usuarios (transacciones, pagos,
  categorías) **no se traslada** a su nueva cuenta/espacio v2. Cada uno
  arranca con datos en cero, igual que cualquier usuario nuevo.
- Sus datos v1 no se pierden — siguen existiendo en las colecciones legado
  hasta que una sesión futura, con autorización explícita, ejecute el paso 9
  del plan §12.3 ("después de dos versiones estables, retirar
  servicios/colecciones legado"). Hasta entonces son consultables solo por
  quien tenga acceso directo a Firestore, no desde la app.
- No hace falta ninguna sesión de "migración masiva" en el plan: el paso 7 de
  §12.3 queda resuelto por esta decisión, no por una sesión de ingeniería
  adicional. `scripts/migration/migrateTransactions.ts`/`migrateCategories.ts`
  ya no tienen un usuario objetivo pendiente de ejecución — su trabajo
  termina en el usuario ya migrado por S-05.8b.
- Cualquier confusión de un usuario real al ver su historial vacío es un
  costo de producto aceptado explícitamente, no un bug a corregir después.
- El paso 8 de §12.3 ("cambiar lectura principal a v2") sigue condicionado a
  que cada usuario haya completado su propio re-registro, no a una fecha
  única para todos — el corte es por usuario, no por el sistema.

## Alternativas consideradas

- **Migración automática al primer login post-release** (ejecutar
  `migrateTransactions`/`migrateCategories`/`migrateBills` para el uid al
  detectar que aún no tiene `cutoverFlag`). Descartado: exigiría diseñar y
  probar un flujo de reconciliación en caliente (comparar agregados,
  manejar los 53 pendientes de revisión y las 3 categorías sin resolver sin
  intervención humana) que hoy no existe ni está especificado — el mismo
  riesgo que S-05.8b ya marcó como "pieza de producto que no existe
  todavía".
- **Ejecutar los scripts de migración por lotes contra el resto de usuarios
  antes del release**, activando su `cutoverFlag` de antemano (mismo camino
  que el usuario ya migrado). Descartado por decisión de producto: se
  prefiere que cada usuario reinicie limpio en vez de heredar pendientes de
  revisión sin resolver de datos que nadie va a auditar uno por uno.
