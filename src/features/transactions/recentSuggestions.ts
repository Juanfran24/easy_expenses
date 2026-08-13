import { FinanceTransaction, TransactionType } from "../../models/FinanceTransaction";

export interface RecentTransactionSuggestion {
  accountId?: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  categoryId?: string;
}

// Anexo §7.2/§8.2: "mostrar cuenta y categoría recientes como sugerencias,
// sin seleccionarlas de forma silenciosa" — esta función solo encuentra el
// candidato; la pantalla decide si mostrarlo (p. ej. si sigue siendo
// seleccionable, no archivado) y nunca lo aplica sin que el usuario toque la
// sugerencia. Asume `transactions` ya ordenadas por `occurredAt` descendente
// (lo que `listTransactions` ya garantiza) — no reordena por su cuenta.
export const findRecentSuggestion = (
  transactions: FinanceTransaction[],
  type: TransactionType
): RecentTransactionSuggestion | undefined => {
  const match = transactions.find((tx) => tx.type === type && tx.status === "posted");
  if (!match) return undefined;

  if (type === "transfer") {
    return {
      sourceAccountId: match.sourceAccountId,
      destinationAccountId: match.destinationAccountId,
    };
  }
  return { accountId: match.accountId, categoryId: match.categoryId };
};
