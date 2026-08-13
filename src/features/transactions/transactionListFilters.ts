import { FinanceTransaction } from "../../models/FinanceTransaction";

// S-05.6: "búsqueda" de la ficha se resuelve client-side sobre las páginas ya
// descargadas (payee/nota/cuenta/categoría), no como una consulta de texto
// completo contra Firestore (no existe infraestructura de búsqueda en el
// plan). Cuenta/categoría/periodo sí son filtros server-side reales
// (transactionsRepository#listTransactionsPage) porque esos sí tienen
// índices compuestos razonables; texto libre no los tiene.
export const matchesTransactionSearch = (
  transaction: FinanceTransaction,
  searchText: string,
  accountName?: string,
  categoryName?: string
): boolean => {
  const needle = searchText.trim().toLowerCase();
  if (!needle) return true;
  const haystacks = [transaction.payee, transaction.note, accountName, categoryName];
  return haystacks.some((value) => !!value && value.toLowerCase().includes(needle));
};

// Selector puro (plan §15: "evitar recalcular... mediante múltiples
// recorridos"). Un solo `.filter()` para lo que en la pantalla v1
// (`src/screens/Transactions/index.tsx`) eran varias llamadas a
// `getFilteredTransactions()` por render (una para el largo, otra para el
// map). La pantalla memoiza el resultado con `useMemo`; esta función en sí
// misma no cachea nada, solo evita el trabajo redundante dentro de una
// misma llamada.
export const filterTransactionsBySearch = (
  transactions: FinanceTransaction[],
  searchText: string,
  accountNameById: Record<string, string>,
  categoryNameById: Record<string, string>
): FinanceTransaction[] => {
  if (!searchText.trim()) return transactions;
  return transactions.filter((transaction) =>
    matchesTransactionSearch(
      transaction,
      searchText,
      transaction.accountId ? accountNameById[transaction.accountId] : undefined,
      transaction.categoryId ? categoryNameById[transaction.categoryId] : undefined
    )
  );
};
