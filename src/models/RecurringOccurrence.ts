// Plan §8.4/§10: `spaces/{spaceId}/recurringOccurrences/{occurrenceId}` — el
// análogo de `BillOccurrence` para un `RecurringRule` (ingreso/gasto que no
// es obligación). Solo tres estados persistidos, mismo criterio que
// `BillOccurrenceStatus` (models/BillOccurrence.ts): "pending" reemplaza a
// "scheduled" (plan §8.4: "no auto-publica dinero en v1; presenta pendientes
// para confirmar" — no hay "due"/"overdue" derivado aquí porque una
// ocurrencia recurrente no vence, solo espera confirmación). "confirmed"
// reemplaza a "paid" (aplica tanto a ingreso como a gasto, por eso no se
// llama "paid"). La transición pending -> confirmed/skipped y el batch que
// la ejecuta (crear la FinanceTransaction vinculada) son alcance de S-07.2
// (plan: "RecurringOccurrence pendiente... no auto-publicar dinero en v1"),
// mismo split que BillOccurrence (S-06.1 dejó el estado, S-06.5 el batch).
export type RecurringOccurrenceStatus = "pending" | "confirmed" | "skipped";

export interface RecurringOccurrence {
  id: string;
  ruleId: string;
  // Nombrado como `FinanceTransaction.occurredAt` (no `dueAt`, que es
  // vocabulario de obligación/vencimiento): esta ocurrencia no vence, es la
  // fecha en la que el ingreso/gasto recurrente debería registrarse.
  occurredAt: Date;
  amountMinor: number;
  status: RecurringOccurrenceStatus;
  confirmedAt?: Date | null;
  linkedTransactionId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

// Mismo patrón que SerializedBillOccurrence (models/BillOccurrence.ts).
export type SerializedRecurringOccurrence = Omit<
  RecurringOccurrence,
  "occurredAt" | "confirmedAt" | "createdAt" | "updatedAt"
> & {
  occurredAt: string;
  confirmedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export const serializeRecurringOccurrence = (
  occurrence: RecurringOccurrence
): SerializedRecurringOccurrence => ({
  ...occurrence,
  occurredAt: occurrence.occurredAt.toISOString(),
  confirmedAt:
    occurrence.confirmedAt == null ? occurrence.confirmedAt : occurrence.confirmedAt.toISOString(),
  createdAt: occurrence.createdAt.toISOString(),
  updatedAt: occurrence.updatedAt.toISOString(),
});

export const deserializeRecurringOccurrence = (
  occurrence: SerializedRecurringOccurrence
): RecurringOccurrence => ({
  ...occurrence,
  occurredAt: new Date(occurrence.occurredAt),
  confirmedAt:
    occurrence.confirmedAt == null ? occurrence.confirmedAt : new Date(occurrence.confirmedAt),
  createdAt: new Date(occurrence.createdAt),
  updatedAt: new Date(occurrence.updatedAt),
});
