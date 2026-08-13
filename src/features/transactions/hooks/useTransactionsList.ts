import { useInfiniteQuery } from "@tanstack/react-query";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  listTransactionsPage,
  TransactionsPageCursor,
} from "../../../data/firebase/repositories/transactionsRepository";
import { resolvePeriodRange, TransactionPeriodPreset } from "../transactionPeriods";

export interface TransactionsListFilter {
  accountId?: string;
  categoryId?: string;
  period: TransactionPeriodPreset;
}

// S-05.6: primer consumidor con paginación real de
// `spaces/{spaceId}/transactions` (S-05.5 solo tenía `listTransactions` con
// una cota simple para sugerencias recientes). `pageParam` es el cursor
// devuelto por la página anterior (`TransactionsPageCursor`), no un número
// de página: Firestore pagina por posición del último documento, no por
// offset.
export const useTransactionsList = (filter: TransactionsListFilter, pageSize = 20) => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { startAt, endAt } = resolvePeriodRange(filter.period);

  return useInfiniteQuery({
    queryKey: queryKeys.transactionsList(activeSpaceId ?? "no-space", filter, pageSize),
    queryFn: ({ pageParam }: { pageParam?: TransactionsPageCursor }) =>
      listTransactionsPage(
        activeSpaceId as string,
        { accountId: filter.accountId, categoryId: filter.categoryId, startAt, endAt },
        pageSize,
        pageParam
      ),
    initialPageParam: undefined as TransactionsPageCursor | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!activeSpaceId,
  });
};
