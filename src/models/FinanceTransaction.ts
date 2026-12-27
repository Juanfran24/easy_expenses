import { CurrencyCode } from "../domain/money";

export type TransactionType = "income" | "expense" | "transfer";
export type TransactionStatus = "pending" | "posted" | "void";

// Plan §9: modelo objetivo de PR-05 (repositorio, converter y pantallas
// todavía no existen, eso es S-05.x). Se declara ya, tal como el plan,
// sin variación, porque el selector puro de balance (S-04.5) necesita un
// tipo de entrada real en vez de uno ad hoc que habría que reconciliar
// después con este mismo modelo.
export interface FinanceTransaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  amountMinor: number;
  currency: CurrencyCode;
  occurredAt: Date;
  accountId?: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  categoryId?: string;
  payee?: string;
  note?: string;
  costNature?: "fixed" | "variable";
  billOccurrenceId?: string;
  recurringOccurrenceId?: string;
  paidByMemberId?: string;
  // S-05.3 (ADR-0009), mismo patrón aditivo que SpaceCategory en S-05.2:
  // el plan §9 no incluye estos campos en la forma "objetivo" de
  // FinanceTransaction, pero §12.1 exige auditabilidad ("legacyId,
  // migratedAt... cuando corresponda") y la idempotencia de la migración
  // ("repetir no duplica") necesita poder identificar qué documento legado
  // originó cada transacción v2. Ausentes en cualquier transacción creada
  // directamente en v2 (S-05.4 en adelante).
  legacyId?: string;
  migratedAt?: Date;
  // §12.2: "paymentMethod → Campo legado temporal: no derivar una cuenta
  // específica; retirar tras revisión del usuario". Vive aquí solo para que
  // una sesión futura (probablemente cuando el usuario reasigne la cuenta
  // real de cada transacción migrada) pueda mostrarlo y luego retirarlo;
  // ninguna pantalla v2 lo lee ni lo escribe todavía.
  paymentMethod?: "cash" | "electronic";
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

// Versión de FinanceTransaction con fechas como string ISO, para pasar una
// transacción por parámetros de navegación al editarla (React Navigation
// solo admite datos serializables) — mismo patrón que
// models/Transaction.ts#SerializedTransaction (S-05.5, formulario v2).
export type SerializedFinanceTransaction = Omit<
  FinanceTransaction,
  "occurredAt" | "migratedAt" | "createdAt" | "updatedAt"
> & {
  occurredAt: string;
  migratedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export const serializeFinanceTransaction = (
  tx: FinanceTransaction
): SerializedFinanceTransaction => ({
  ...tx,
  occurredAt: tx.occurredAt.toISOString(),
  migratedAt: tx.migratedAt?.toISOString(),
  createdAt: tx.createdAt.toISOString(),
  updatedAt: tx.updatedAt.toISOString(),
});

// Inverso de `serializeFinanceTransaction` (S-05.7): el detalle recibe una
// `SerializedFinanceTransaction` por parámetros de navegación (igual que el
// formulario de edición) pero necesita un `FinanceTransaction` real con
// `Date` para mostrar la fecha y para construir un duplicado
// (`duplicateTransaction.ts`).
export const deserializeFinanceTransaction = (
  tx: SerializedFinanceTransaction
): FinanceTransaction => ({
  ...tx,
  occurredAt: new Date(tx.occurredAt),
  migratedAt: tx.migratedAt ? new Date(tx.migratedAt) : undefined,
  createdAt: new Date(tx.createdAt),
  updatedAt: new Date(tx.updatedAt),
});
