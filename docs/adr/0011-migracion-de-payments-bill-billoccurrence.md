# ADR-0011: Migración de Payments — extensión de `Bill`/`BillOccurrence`, resolución de categoría compartida, y regla de una sola categoría

- **Estado**: aceptada
- **Fecha**: 2026-08-14
- **Sesión**: S-06.2

## Contexto

Plan §12.2 fija el mapeo `Payment` (v1) → `Bill` no recurrente + `BillOccurrence` (v2) — preservar vencimiento, monto, estado y `legacyId`; `defaultAccountId = null` porque `paymentSources` (categorías de ingreso mal usadas como "fuente de pago") no permiten inferir una cuenta real; varias categorías en `Payment.categories` → categoría única cuando hay una sola, `needsReview` cuando hay varias — y §12.1 exige `legacyId`/`migratedAt` para auditabilidad. Igual que `FinanceTransaction` (ADR-0009), **`Bill` y `BillOccurrence` tienen forma exacta fijada en el plan §9** (S-06.1 los declaró sin variación) y esa forma no incluye `legacyId`/`migratedAt` — la propia ficha de S-06.1 dejó anotado que extenderlos es trabajo de esta sesión, no de la anterior.

Dos piezas más sin resolver por el plan, consultadas antes de implementar (mismo patrón que S-05.2/S-05.3):

1. `resolveV2CategoryId` (la función que resuelve una referencia de categoría legado contra las categorías v2 ya migradas, con el caso especial de ids sintéticos `default-*`) ya existía, pero vivía privada dentro de `transactionMigrationPlan.ts` (S-05.3) — `Payment.categories[0]` necesita exactamente el mismo algoritmo.
2. `Bill.timezone` es un campo obligatorio del modelo que ninguna migración anterior necesitaba (`FinanceTransaction` no tiene zona horaria propia).

## Decisión

1. **`Bill` y `BillOccurrence` se extienden con los mismos dos campos opcionales que `FinanceTransaction`/`SpaceCategory`**:
   ```ts
   legacyId?: string;
   migratedAt?: Date;
   ```
   En ambos documentos, no solo en `Bill`: el plan §12.1 dice "cada documento conserva legacyId, migratedAt... cuando corresponda", y un `Payment` produce dos documentos v2 (`Bill` + `BillOccurrence`), ambos con procedencia legado real. La comprobación de idempotencia ("¿ya migré este pago?") solo consulta `Bill.legacyId` — basta un punto de verdad porque ambos documentos se crean siempre juntos, en el mismo batch, nunca por separado.
2. **`resolveV2CategoryId` (+ `V2CategoryIndexEntry`, `OwnerMigrationContext`, `OwnerMigrationContextByOwner`) se mueven de `transactionMigrationPlan.ts` a `categoryResolution.ts`.** Es el mismo algoritmo, carácter por carácter, que `billMigrationPlan.ts` necesita para `Payment.categories[0]`; duplicar 40 líneas de resolución con un caso especial no trivial (ids sintéticos por nombre+tipo antes que por id literal) arriesgaba que un fix futuro corrigiera una copia y no la otra. `transactionMigrationPlan.ts` pasa a importarlas desde `categoryResolution.ts` sin cambiar su comportamiento (cubierto por la suite existente, que sigue pasando sin modificar sus aserciones salvo el fixture de contexto).
3. **`OwnerMigrationContext` gana `spaceTimezone: string`**, leído del mismo documento `spaces/{spaceId}` que ya provee `spaceBaseCurrency` — sin costo adicional de lectura. `transactionMigrationPlan.ts`/`applyTransactionMigration.ts` reciben el campo pero no lo consumen (dato real ya disponible, no fabricado); solo `billMigrationPlan.ts` lo usa para poblar `Bill.timezone`.
4. **Igual que S-05.3, un `Payment` con 0 o ≥2 categorías NO se migra.** Se reporta `needsReview` ("requiere selección manual", mismo texto que `dryRunReport.ts` ya usaba desde S-05.1 para el mismo caso) y el pago queda solo en v1 hasta resolución manual — nunca se inventa cuál categoría "ganó". Con exactamente una categoría, se resuelve con el mismo criterio "sin inferencias peligrosas" que `FinanceTransaction`: si no resuelve, `unresolvedCategory`, tampoco se migra.
5. **`BillOccurrence.status` se deriva de `Payment.isPaid`**: `true` → `"paid"` (con `paidAt` = `Payment.paidDate` si existe); `false`/ausente → `"scheduled"`. V1 no tenía "omitir", así que ningún `Payment` migra a `"skipped"`. Ninguna ocurrencia migrada trae `linkedTransactionId`: v1 nunca creó una transacción real al marcar un pago como pagado (`markAsPaid` solo cambiaba el propio documento, hallazgo ya confirmado en el plan §6.2) — no hay ninguna transacción legado que vincular.
6. **`Payment.alertDaysBefore` se traslada a `Bill.reminderOffsetsDays`** como arreglo de un elemento (`[alertDaysBefore]`) cuando existe, `[]` en caso contrario — carga directa de un dato ya real del usuario, no una invención; evita perder en silencio un recordatorio que la persona ya había configurado.
7. **`Bill.defaultAccountId` siempre `null`** (regla explícita del plan §12.2, sin excepción); `Bill.recurrence` siempre `null` (`Payment` v1 no tiene ningún campo de frecuencia/intervalo); `Bill.active` siempre `true`.
8. **Escritura atómica por candidato**: cada `Payment` migrado genera un `Bill` y su `BillOccurrence` en el mismo `batch.commit()` (dos escrituras, nunca una sin la otra) — evita un estado a medias si el script se interrumpe entre ambas.
9. **Depende de que S-05.2 ya haya corrido contra el mismo proyecto**, igual que S-05.3: la resolución de categoría lee `spaces/{spaceId}/categories` real. Un proyecto sin esa migración simplemente resuelve cero categorías y reporta todo como `unresolvedCategory`.

## Consecuencias

- Cada `Bill`/`BillOccurrence` migrado es auditable (`legacyId`/`migratedAt` en ambos) e idempotente (`npm run migration:bills -- --apply` repetido no duplica, verificado en `test/migration/migrateBills.emulator.test.ts`).
- `transactionMigrationPlan.ts` pierde código propio (resolución de categoría) a favor de `categoryResolution.ts`, sin cambio de comportamiento — refactor motivado por esta sesión, no un cambio de alcance de S-05.3.
- `Payment`s con varias/ninguna categoría, o con categoría irresoluble, quedan sin equivalente v2 hasta resolución manual — mismo trade-off que ADR-0009 aceptó para transacciones, ahora aplicado a pagos.
- `firestore.rules` acepta `legacyId`/`migratedAt` opcionales en `bills`/`billOccurrences` (inmutables tras crear) aunque solo el Admin SDK los escriba hoy — mismo criterio "el modelo v2 nace protegido" que ADR-0008/ADR-0009 ya establecieron.
- La reconciliación de cierre (plan §12.3: "conteo y monto de pagos totales, pagados y pendientes idénticos antes/después") se verifica sobre el conjunto de candidatos migrados, no sobre el total crudo de `payments` legado — mismo criterio que ADR-0009 usó para transacciones.

## Alternativas consideradas

- **No mover `resolveV2CategoryId`; copiarla tal cual en `billMigrationPlan.ts`.** Descartado: 40 líneas de lógica con un caso especial sutil (resolución de ids sintéticos por nombre+tipo antes que por id literal, documentado con su propio comentario extenso) duplicadas en dos archivos es exactamente el tipo de deuda que un fix futuro corrige en un lugar y olvida en el otro.
- **`Bill.timezone` fijo (`"America/Bogota"`) en vez de leerlo del espacio.** Descartado: mismo criterio que `ensureLegacyUserSpace`/`spaceBootstrap.ts` ya usan para bootstrap de espacios (documentado como aceptable porque hoy todos los usuarios reales son colombianos), pero aquí el espacio YA existe con su propio `timezone` real — usarlo cuesta lo mismo que fijarlo y es más correcto si algún día deja de ser cierto que todos los espacios son `America/Bogota`.
- **Migrar un `Payment` con varias categorías repartiendo el monto o eligiendo la primera.** Descartado: fabricaría una decisión financiera (a qué categoría corresponde el gasto) que no está en el dato original — mismo criterio "sin inferencias peligrosas" del plan §12.1.
