# Ocultar montos · Plan

**Diseño:** [2026-12-22-ocultar-montos-design.md](../specs/2026-12-22-ocultar-montos-design.md)

**Enfoque:** `formatMoney` sigue puro. Las pantallas piden el formateador a `useMoneyFormat()`, que devuelve el real o el oculto según un estado de Zustand. El guardado va en un archivo aparte, para que las pantallas no dependan de AsyncStorage.

## Casos que hay que cubrir

- La preferencia no se ha leído o no se puede leer: montos ocultos.
- Tocar el ojo antes de que termine la lectura: manda el toque.
- Filas memorizadas: cambian al tocar el ojo.
- Saldos negativos: conservan el signo.
- Las confirmaciones muestran el monto real.

## Tareas

- [ ] **1. Base.** `src/domain/money/mask.ts` (`maskMoney`, `describeMaskedMoney`), `src/features/hidden-amounts/{store,persistence}.ts` y el texto accesible en `Typography`.
- [ ] **2. Botón.** `HideAmountsButton` en `SpaceHeader`; lectura al arrancar en `src/app`.
- [ ] **3. Pantallas.** Sustituir `formatMoney` por `useMoneyFormat()` donde se muestra un monto, salvo `AmountField`, `PendingAlertsSheet`, las confirmaciones y los recordatorios. Una prueba recorre `src` y falla si aparece otro uso directo.
- [ ] **4. Verificación.** Jest, tipos, lint y pasada en el emulador, también con letra grande.
