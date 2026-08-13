# ADR-0009: Migración de transacciones — extensión de `FinanceTransaction`, mapeo de campos sin cubrir por el plan, y alcance aditivo sin categoría no migrable

- **Estado**: aceptada
- **Fecha**: 2026-08-13
- **Sesión**: S-05.3

## Contexto

Plan §12.2 fija el mapeo `Transaction` (v1) → `FinanceTransaction` (v2) — `amount`→`amountMinor`, `date`→`occurredAt`, `ingreso/gasto`→`income/expense`, cuenta "Sin asignar", `localTypeTransaction`→`costNature` sin crear recurrencia, `paymentMethod` conservado como campo legado temporal — y §12.1 exige que "cada documento conserva `legacyId`, `migratedAt` y `schemaVersion` cuando corresponda" para toda migración. Pero, a diferencia de `SpaceCategory` (S-05.2, ADR-0008, sin forma fijada por el plan), **`FinanceTransaction` sí tiene una forma exacta declarada en el plan §9**, y esa forma no incluye `legacyId`/`migratedAt`/`paymentMethod`. Además, §9.1 exige que `income`/`expense` tengan `categoryId`, y algunas transacciones legado pueden tener una categoría irresoluble (no migrada aún por S-05.2, o realmente desconocida) — el plan no dice qué hacer con esos documentos.

Estas dos tensiones se consultaron explícitamente con el usuario antes de implementar (mismo patrón que S-05.1/S-05.2: decisión de arquitectura/alcance, no ejecución literal de una ficha ambigua).

## Decisión

1. **`FinanceTransaction` se extiende con tres campos opcionales**, ausentes en el plan §9 pero necesarios para cumplir §12.1 (auditabilidad) y la idempotencia exigida por la ficha ("repetir no duplica"):
   ```ts
   legacyId?: string;
   migratedAt?: Date;
   paymentMethod?: "cash" | "electronic";
   ```
   `legacyId`/`migratedAt` siguen exactamente el precedente de `SpaceCategory` (ADR-0008): permiten la comprobación de idempotencia (¿ya existe una transacción v2 con este `legacyId` en este espacio?) sin volver a resolver nada. `paymentMethod` implementa literalmente la fila de la tabla §12.2 ("Campo legado temporal: no derivar una cuenta específica; retirar tras revisión del usuario") — vive en el documento solo para que una sesión futura (cuando el usuario reasigne manualmente la cuenta real de cada transacción migrada) pueda mostrarlo y después retirarlo. Ninguna pantalla v2 lo lee ni lo escribe todavía.
2. **Una transacción cuya categoría no se puede resolver contra el índice v2 del espacio del usuario NO se migra.** Se reporta como hallazgo `unresolvedCategory` y el documento queda solo en v1 hasta que se resuelva a mano. Mismo criterio "sin inferencias peligrosas" (plan §12.1) que ya usó S-05.2 para su alcance aditivo: nunca se escribe un documento v2 que nazca violando una invariante de §9.1 (`categoryId` obligatorio en income/expense). Otros motivos de exclusión con el mismo tratamiento: `orphan` (sin `userId`), `missingSpace` (usuario sin espacio personal — depende de PR-04), `invalidType` (ni "ingreso" ni "gasto"), `invalidAmount` (no convierte a entero seguro en la moneda del espacio), `invalidDate` (`date` no es `Date` ni `Timestamp`).
3. **Resolución de categoría reutiliza, pero no basta con, `resolveCategoryReference`** (S-05.1): además de decidir "real" vs "default", `transactionMigrationPlan.ts` tiene que encontrar el **id v2 real**. Para "real", busca la categoría v2 cuyo `legacyId` sea el id real legado. Para "default", intenta primero por nombre+tipo entre las categorías v2 ya migradas del usuario (cubre el caso en que S-05.2 **no** materializó el id sintético porque el usuario ya tenía una categoría real con ese nombre+tipo — en ese caso no existe ninguna categoría v2 con `legacyId` = id sintético) y solo si no hay coincidencia busca por `legacyId` = id sintético directamente. Sin este segundo paso, cualquier transacción que referenciara un `default-*` ya cubierto por una categoría real habría quedado marcada `unresolvedCategory` por error.
4. **Mapeo de campos que el plan §12.2 no cubre explícitamente**: `Transaction.name` (obligatorio, mostrado como "Nombre" en `TransactionCard`) → `FinanceTransaction.payee`; `Transaction.description` (opcional) → `FinanceTransaction.note`. Es la correspondencia 1:1 más cercana disponible en el modelo v2 sin fabricar strings combinados ni perder ninguno de los dos datos.
5. **`status` siempre `"posted"`**: v1 no tiene ningún flujo de borrador/pendiente para transacciones (a diferencia de `BillOccurrence`, que sí distingue pendiente/pagada) — toda transacción legado ya ocurrió y quedó registrada.
6. **`createdAt`/`updatedAt` con fallback a `occurredAt`**: son opcionales en el modelo v1 (`src/services/transactions.ts`) y algunos documentos reales pueden no tenerlos. En vez de usar "ahora" (fecha de la migración, sin relación con el dato real), se usa `occurredAt` (el propio `date` de la transacción) como mejor aproximación disponible; si falta `createdAt` pero hay `updatedAt`, `updatedAt` también cae a `createdAt` para no quedar antes de su propio "creado".
7. **Alcance de esta sesión: solo `transactions`.** `Payment` → `Bill`/`BillOccurrence` es S-06.2 (PR-06), sesión aparte con su propio modelo destino (`Bill`/`BillOccurrence`, plan §9) — no se toca aquí.
8. **Depende de que S-05.2 ya haya corrido contra el mismo proyecto**: la resolución de categoría lee `spaces/{spaceId}/categories` real, no el legado. Un proyecto donde S-05.2 no corrió todavía simplemente resuelve cero categorías y reporta todo como `unresolvedCategory` — no lanza, no falla, no migra a medias.

## Consecuencias

- Cada transacción v2 creada por esta migración es auditable (`legacyId`/`migratedAt`) e idempotente (`npm run migration:transactions -- --apply` repetido no duplica, verificado en `test/migration/migrateTransactions.emulator.test.ts`).
- El bug heredado de la Sesión 2.2/documentado en ADR-0008 ("Sin categoría" en pantalla cuando el id guardado es sintético) queda resuelto **en los documentos v2 migrados** — no en v1, que sigue mostrando el mismo comportamiento hasta el cutover de S-05.8.
- **Transacciones con categoría irresoluble quedan sin equivalente v2** hasta que se resuelvan a mano (crear la categoría real que falta, o corregir el dato legado). Esto es intencional, no un olvido: la alternativa (migrar con `categoryId` ausente) habría creado documentos que ya nacen inválidos según §9.1, que una sesión futura tendría que detectar y reparar de todas formas.
- `paymentMethod` es deuda conocida y aceptada: vive en el documento v2 sin ningún consumidor todavía. Candidato a retirarse cuando exista un flujo de "reasignar cuenta real" (probablemente PR-06 en adelante, no fijado todavía).
- La reconciliación de cierre (plan §12.3: "suma de ingresos y gastos... antes/después", "balance de 'Sin asignar' igual al neto histórico") se verifica sobre el conjunto de candidatos migrados, no sobre el total crudo de `transactions` legado — los documentos excluidos por un hallazgo (huérfanos, categoría sin resolver, etc.) se reportan aparte y no se pretende que su monto ya esté reflejado en v2.

## Alternativas consideradas

- **Migrar igual con `categoryId` ausente/vacío cuando no se puede resolver.** Descartado: crea documentos v2 que nacen violando la invariante §9.1 desde el primer momento, sin que ningún repositorio real los hubiera escrito así.
- **No extender `FinanceTransaction`; llevar la idempotencia en una estructura aparte (índice fuera del documento).** Descartado: más complejo, menos auditable por documento individual, y rompe el precedente ya establecido por `SpaceCategory` sin ninguna ganancia real — ambos casos son la misma necesidad (§12.1) resuelta de la misma forma.
