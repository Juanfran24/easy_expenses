import { FinanceTransaction } from "../../models/FinanceTransaction";

// Plan §8.2 ("Permitir duplicar una transacción desde el detalle") y cierre
// de S-05.7 ("duplicar no arrastra el vínculo a la obligación original").
// Puro: construye el borrador que se pasa a `CreateTransactionV2` como una
// creación nueva (`isEditing: false`), no como una edición — reutiliza el
// formulario v2 tal cual en vez de duplicar su lógica de guardado.
// `billOccurrenceId`/`recurringOccurrenceId`/`legacyId`/`migratedAt`/
// `paidByMemberId` se omiten a propósito (no se copian del original): una
// copia es una transacción nueva, no continúa el linaje ni los vínculos de
// la original. `id` se conserva sin usarse — `CreateTransactionV2` no lo lee
// en su camino de creación, solo en el de edición.
export const buildDuplicateTransactionDraft = (
  original: FinanceTransaction,
  now: Date = new Date()
): FinanceTransaction => ({
  id: original.id,
  type: original.type,
  status: "posted",
  amountMinor: original.amountMinor,
  currency: original.currency,
  occurredAt: now,
  accountId: original.accountId,
  sourceAccountId: original.sourceAccountId,
  destinationAccountId: original.destinationAccountId,
  categoryId: original.categoryId,
  payee: original.payee,
  note: original.note,
  costNature: original.costNature,
  createdBy: original.createdBy,
  updatedBy: original.updatedBy,
  createdAt: now,
  updatedAt: now,
  schemaVersion: 2,
});
