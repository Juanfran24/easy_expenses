import { FinanceTransaction, TransactionStatus, TransactionType } from "../../models/FinanceTransaction";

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

// U-05.2 (anexo §8.4): segmentos "Todos, Ingresos, Gastos y Transferencias"
// y chip de estado. `type`/`status` no son server-side (a diferencia de
// accountId/categoryId/periodo): agregarlos a `listTransactionsPage`
// exigiría un índice compuesto nuevo por cada combinación con
// accountId/categoryId, fuera del alcance `L` de esta ficha (mismo criterio
// de S-05.6 para "filtrar por cuenta no trae transferencias que la
// involucren"). Se filtran aquí, sobre las páginas ya descargadas — como la
// búsqueda ya hacía.
export type TransactionTypeFilter = "all" | TransactionType;
export type TransactionStatusFilter = "all" | TransactionStatus;
export type CostNatureFilter = "all" | "fixed" | "variable";

// Único recorrido (plan §15) que reemplaza encadenar
// `filterTransactionsByType` + `filterTransactionsByStatus` +
// `filterTransactionsBySearch` por separado — mismo criterio que ya dejó
// escrito S-05.6 para no recorrer el arreglo más de una vez por render.
export const filterTransactionsList = (
  transactions: FinanceTransaction[],
  filters: {
    searchText: string;
    type: TransactionTypeFilter;
    status: TransactionStatusFilter;
    costNature?: CostNatureFilter;
    accountNameById: Record<string, string>;
    categoryNameById: Record<string, string>;
  }
): FinanceTransaction[] => {
  const needle = filters.searchText.trim().toLowerCase();
  return transactions.filter((transaction) => {
    if (filters.type !== "all" && transaction.type !== filters.type) return false;
    if (filters.status !== "all" && transaction.status !== filters.status) return false;
    if (
      filters.costNature &&
      filters.costNature !== "all" &&
      (transaction.type !== "expense" || (transaction.costNature === "fixed") !== (filters.costNature === "fixed"))
    ) {
      return false;
    }
    if (!needle) return true;
    return matchesTransactionSearch(
      transaction,
      filters.searchText,
      transaction.accountId ? filters.accountNameById[transaction.accountId] : undefined,
      transaction.categoryId ? filters.categoryNameById[transaction.categoryId] : undefined
    );
  });
};
