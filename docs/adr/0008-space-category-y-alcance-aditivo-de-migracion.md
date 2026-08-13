# ADR-0008: Modelo `SpaceCategory` (income/expense) y migración de categorías aditiva, sin editar v1

- **Estado**: aceptada
- **Fecha**: 2026-08-13
- **Sesión**: S-05.2

## Contexto

Plan §10 fija `spaces/{spaceId}/categories/{categoryId}` como ruta del árbol v2, y §12.2 fija el mapeo: *"Categorías por defecto con id sintético → Categorías persistidas: resolver por nombre + tipo; guardar ids reales"*. Pero, a diferencia de `Space`/`Account`/`FinanceTransaction`, **el plan §9 (modelo de dominio objetivo) no declara la forma de `Category` v2** — es un vacío real, no una decisión ya tomada que esta ADR se limite a registrar (como sí fue el caso de ADR-0003/0004/0005/0006).

Además, la ficha de S-05.2 dice que esta sesión "incluye el pendiente heredado de la Sesión 2.2: transacciones y pagos que puedan haber quedado apuntando a un id `default-*`". Investigación previa a implementar confirmó que esto **no es teórico**: tanto el formulario de Transacciones (`src/screens/Transactions/CreateAndEdit/index.tsx:79`) como el de Pagos (`src/screens/Payments/index.tsx:67`) permiten seleccionar una categoría por defecto (`src/features/categories/hooks/useCategories.ts` → `mergeWithDefaultCategories`) y guardan su id sintético (`"default-Tipo-Nombre"`) literalmente en Firestore si el usuario no tiene ya una categoría real con ese nombre+tipo — sin ninguna validación ni materialización en el camino de guardado. Es plausible que ya existan documentos `transactions`/`payments` reales así.

Se preguntó explícitamente al usuario si esta sesión debía, además de crear categorías v2, editar en el sitio los documentos `transactions`/`payments` v1 existentes que hoy apuntan a un id sintético (corrigiendo el bug de pantalla ya mismo) — y se eligió **no hacerlo**: alcance aditivo únicamente.

## Decisión

1. **`SpaceCategory`** (`src/models/SpaceCategory.ts`) es el modelo v2:
   ```ts
   export type SpaceCategoryType = Extract<TransactionType, "income" | "expense">;

   interface SpaceCategory {
     id: string; name: string; type: SpaceCategoryType; icon: string; color: string;
     archivedAt?: Date | null;
     legacyId?: string; migratedAt?: Date;
     createdBy: string; createdAt: Date; updatedAt: Date; schemaVersion: 2;
   }
   ```
   `type` usa `"income"|"expense"` — el mismo literal que `FinanceTransaction.type` (vía `Extract<TransactionType, ...>`), no `"Ingreso"|"Gasto"` como la `Category` v1 homónima en el mismo directorio. Plan §9.1 exige "la categoría debe corresponder al tipo de transacción"; comparar enums en dos idiomas distintos habría sido fricción permanente para cada sesión futura que valide esa invariante (S-05.4 en adelante). `Extract<>` liga ambos tipos en tiempo de compilación: no pueden divergir por accidente.
2. **`legacyId`/`migratedAt`** (plan §12.1, auditable): `legacyId` es el id de la categoría v1 real que se migró 1:1, **o** el id sintético `"default-Tipo-Nombre"` cuando la categoría se materializó desde el catálogo de defaults porque algún documento legado la referenciaba. Ambos casos son "el identificador antiguo que esto reemplaza" — permite además la comprobación de idempotencia (¿ya existe una categoría v2 con este `legacyId`?) sin volver a resolver nombre+tipo cada vez.
3. **Migración deliberadamente aditiva, nunca edita v1**: `scripts/migration/migrateCategories.ts` solo **crea** documentos nuevos en `spaces/{spaceId}/categories`. Nunca llama a `update`/`set` sobre un documento `transactions`/`payments` existente — verificado con una prueba de integración dedicada contra el emulador (`test/migration/migrateCategories.emulator.test.ts`, "nunca edita transactions/payments existentes"). El pendiente heredado de la Sesión 2.2 se resuelve dejando lista la categoría v2 real a la que S-05.3 podrá apuntar cuando migre esas transacciones/pagos — no reescribiendo el histórico v1 ahora. El bug de pantalla ("Sin categoría" cuando el id guardado es sintético) sigue visible en la app v1 hasta que S-05.3 migre esa transacción/pago a v2; documentado como riesgo conocido, no oculto.
4. **`spaces/{spaceId}/categories` sigue sin reglas de Firestore propias** (mismo patrón que S-04.4/S-04.6: la colección se implementa en una sesión, sus reglas llegan en otra dedicada). El Admin SDK ignora las reglas, así que esta sesión no las necesita para escribir; el deny-by-default de `{document=**}` protege la colección igual de bien hasta que una sesión futura construya el repositorio/UI cliente que sí las necesite.
5. **`MigrationRunSummary` se generaliza a `Record<string, number>`** (revisión sobre S-05.1): la forma rígida que S-05.1 le dio (`documentCounts`/`orphans`/`nonIntegerAmounts`/...) encajaba con el dry-run pero no con esta migración (candidatos/creadas/yaMigradas/sinEspacio). Cada script arma su propio resumen; el único invariante que sigue viviendo en código es "un run `dry-run` no puede reportar `writesPerformed !== 0`".

## Consecuencias

- S-05.3 (migración de transacciones) puede resolver cada `category`/`categories[]` legado contra `spaces/{spaceId}/categories` por `legacyId`, reutilizando exactamente el mismo `resolveCategoryReference` que ya usan el dry-run (S-05.1) y este plan de migración.
- **No construido en esta sesión, deliberadamente**: converter Zod ni repositorio de lectura cliente (`spaceCategoriesRepository.ts`) para `SpaceCategory` — nada bajo `src/` los necesita todavía (ninguna pantalla lee v2 categorías hasta S-05.5+). Se construyen cuando exista un consumidor real, no antes.
- **No construido en esta sesión, deliberadamente**: reglas de Firestore para `spaces/{spaceId}/categories`. Cualquier sesión que las necesite antes de que llegue su turno natural debe fijarlo explícitamente, no asumir que ya existen solo porque la colección tiene datos.
- El bug de "id sintético guardado en producción" (Transacciones/Pagos v1) sigue sin corregirse en el dato ya existente hasta S-05.3. Riesgo conocido y aceptado explícitamente por el usuario, no un olvido.

## Alternativas consideradas

- **Editar `transactions`/`payments` v1 en el sitio para reemplazar el id sintético por el real v1.** Descartado por decisión explícita del usuario: implica escribir sobre documentos financieros ya existentes (mayor riesgo que solo crear categoría nuevas) para resolver un problema que de todas formas desaparece cuando S-05.3 migre esos mismos documentos a v2 semanas después. Revisar si conviene retomarlo si S-05.3 se retrasa mucho y el bug de pantalla se vuelve molesto en producción mientras tanto.
- **`SpaceCategoryType` en español (`"Ingreso"|"Gasto"`), igual que v1.** Descartado: obligaba a mantener una tabla de traducción permanente contra `FinanceTransaction.type` para validar la invariante "categoría corresponde al tipo" en cada sesión futura que la toque.
