import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useStore } from "../../../store";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  listTransactionsPage,
  TransactionsPageCursor,
} from "../../../data/firebase/repositories/transactionsRepository";
import {
  resolveBudgetMonthRange,
  resolvePeriodRange,
  TransactionPeriodPreset,
} from "../transactionPeriods";

export interface TransactionsListFilter {
  accountId?: string;
  categoryId?: string;
  period: TransactionPeriodPreset;
  budgetMonth?: { periodKey: string; timezone: string };
  // U-05.2: default "desc" (comportamiento previo a esta sesión) para no
  // romper a ningún llamador que no lo pase todavía.
  order?: "asc" | "desc";
}

// S-05.6: primer consumidor con paginación real de
// `spaces/{spaceId}/transactions` (S-05.5 solo tenía `listTransactions` con
// una cota simple para sugerencias recientes). `pageParam` es el cursor
// devuelto por la página anterior (`TransactionsPageCursor`), no un número
// de página: Firestore pagina por posición del último documento, no por
// offset.
export const useTransactionsList = (filter: TransactionsListFilter, pageSize = 20) => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const periodKey = useStore((state) => filter.budgetMonth ? null : state.periodKey);
  const budgetPeriodKey = filter.budgetMonth?.periodKey;
  const budgetTimezone = filter.budgetMonth?.timezone;
  const budgetRange = useMemo(
    () => budgetPeriodKey && budgetTimezone
      ? resolveBudgetMonthRange(budgetPeriodKey, budgetTimezone)
      : undefined,
    [budgetPeriodKey, budgetTimezone],
  );
  const { startAt, endAt, endBefore } =
    budgetRange ?? resolvePeriodRange(filter.period, undefined, periodKey);

  return useInfiniteQuery({
    queryKey: [
      ...queryKeys.transactionsList(activeSpaceId ?? "no-space", filter, pageSize),
      budgetRange ? ["budget-month", budgetPeriodKey, budgetTimezone] : periodKey ?? "calendar",
    ],
    queryFn: ({ pageParam }: { pageParam?: TransactionsPageCursor }) =>
      listTransactionsPage(
        activeSpaceId as string,
        {
          accountId: filter.accountId,
          categoryId: filter.categoryId,
          startAt,
          endAt,
          ...(endBefore ? { endBefore } : {}),
          order: filter.order,
        },
        pageSize,
        pageParam
      ),
    initialPageParam: undefined as TransactionsPageCursor | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!activeSpaceId,
  });
};
