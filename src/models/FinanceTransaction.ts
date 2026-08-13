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
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}
