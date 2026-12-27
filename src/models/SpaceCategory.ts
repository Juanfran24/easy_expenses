import { TransactionType } from "./FinanceTransaction";

// Plan §10/§12.2 fija la ruta (`spaces/{spaceId}/categories/{categoryId}`)
// pero, a diferencia de Space/Account/FinanceTransaction, el plan §9 no
// declara la forma de este modelo — decisión propia de S-05.2, documentada
// en ADR-0008.
//
// `type` usa "income"/"expense" (no "Ingreso"/"Gasto" como la `Category`
// v1 en el mismo archivo homónimo) para que sea el mismo literal que
// `FinanceTransaction.type` (`Extract<TransactionType, ...>` liga ambos
// tipos: no pueden divergir en tiempo de compilación) — plan §9.1 exige
// "la categoría debe corresponder al tipo de transacción", y comparar
// enums en dos idiomas distintos habría sido fricción permanente.
export type SpaceCategoryType = Extract<TransactionType, "income" | "expense">;

export interface SpaceCategory {
  id: string;
  name: string;
  type: SpaceCategoryType;
  icon: string;
  color: string;
  archivedAt?: Date | null;
  // Auditable (plan §12.1): id del documento legado que originó esta
  // categoría — el id real de `categories` v1 si venía de una categoría
  // de verdad, o el id sintético "default-Tipo-Nombre" si se materializó
  // desde el catálogo de categorías por defecto (S-05.2). Ausente en
  // cualquier categoría creada directamente en v2 (sesiones futuras).
  legacyId?: string;
  migratedAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}
