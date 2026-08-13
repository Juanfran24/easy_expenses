import React, { useCallback, useMemo, useState } from "react";
import { FlatList, ListRenderItemInfo, RefreshControl, StyleSheet, TouchableOpacity, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import { AppComboBox } from "@/src/components/Inputs/AppComboBox";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { FlexBox } from "@/src/components/FlexBox";
import colors from "@/src/constants/colors";
import { formatMoney } from "@/src/domain/money";
import { useAccounts } from "@/src/features/accounts";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useTransactionsList } from "@/src/features/transactions/hooks/useTransactionsList";
import {
  TRANSACTION_PERIOD_OPTIONS,
  TransactionPeriodPreset,
} from "@/src/features/transactions/transactionPeriods";
import { filterTransactionsBySearch } from "@/src/features/transactions/transactionListFilters";
import { FinanceTransaction, serializeFinanceTransaction } from "@/src/models/FinanceTransaction";
import { classifyLoadError, Navigation } from "@/src/utils";

const PAGE_SIZE = 20;
const ALL_VALUE = "";

// Plan §15: "virtualizar listas y memorizar filas" — este componente vive
// fuera de la pantalla para que su identidad no cambie entre renders (una
// definición inline se recrearía cada vez y anularía `React.memo`).
const TransactionRow = React.memo(
  ({
    transaction,
    accountName,
    categoryName,
    sourceAccountName,
    destinationAccountName,
    onPress,
  }: {
    transaction: FinanceTransaction;
    accountName?: string;
    categoryName?: string;
    sourceAccountName?: string;
    destinationAccountName?: string;
    onPress: (transaction: FinanceTransaction) => void;
  }) => {
    const isTransfer = transaction.type === "transfer";
    const isIncome = transaction.type === "income";

    const title = isTransfer
      ? "Transferencia"
      : transaction.payee?.trim() || categoryName || (isIncome ? "Ingreso" : "Gasto");

    const subtitle = isTransfer
      ? `${sourceAccountName ?? "Cuenta"} → ${destinationAccountName ?? "Cuenta"}`
      : [accountName, categoryName].filter(Boolean).join(" · ") || "Sin cuenta";

    const amountColor = isTransfer
      ? colors.textsAndIcons.main
      : isIncome
      ? colors.complements.green
      : colors.error.main;
    const amountPrefix = isTransfer ? "" : isIncome ? "+" : "-";

    return (
      <TouchableOpacity
        onPress={() => onPress(transaction)}
        accessibilityRole="button"
        style={styles.row}
      >
        <View style={styles.rowIcon}>
          <MaterialIcons
            name={isTransfer ? "swap-horiz" : isIncome ? "arrow-upward" : "arrow-downward"}
            size={22}
            color={amountColor}
          />
        </View>
        <FlexBox style={{ flex: 1 }}>
          <Typography.H6.SemiBold numberOfLines={1}>{title}</Typography.H6.SemiBold>
          <Typography.P4.Regular numberOfLines={1} styles={{ color: colors.textsAndIcons.dark }}>
            {subtitle}
          </Typography.P4.Regular>
          <Typography.P4.Regular styles={{ color: colors.textsAndIcons.dark }}>
            {transaction.occurredAt.toLocaleDateString()}
          </Typography.P4.Regular>
        </FlexBox>
        <Typography.H6.SemiBold styles={{ color: amountColor }}>
          {amountPrefix}
          {formatMoney(transaction.amountMinor, transaction.currency)}
        </Typography.H6.SemiBold>
      </TouchableOpacity>
    );
  }
);
TransactionRow.displayName = "TransactionRow";

// S-05.6: lista v2 sobre `spaces/{spaceId}/transactions` (`listTransactionsPage`,
// FlatList virtualizada, filtros con índice compuesto + búsqueda client-side).
// Mismo patrón ADR-0010 que CreateTransactionV2 (S-05.5): pantalla registrada
// en el navigator para poder probarla, pero sin enlazar todavía desde la
// pestaña de Transacciones — `spaces/{spaceId}/transactions` sigue sin reglas
// de Firestore propias (riesgo arrastrado desde S-05.2/03/04/05).
const TransactionsListV2 = () => {
  const navigation = Navigation();

  const [searchText, setSearchText] = useState("");
  const [period, setPeriod] = useState<TransactionPeriodPreset>("all");
  const [accountId, setAccountId] = useState(ALL_VALUE);
  const [categoryId, setCategoryId] = useState(ALL_VALUE);
  const [refreshing, setRefreshing] = useState(false);

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const transactionsQuery = useTransactionsList({
    accountId: accountId || undefined,
    categoryId: categoryId || undefined,
    period,
  }, PAGE_SIZE);

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);

  const accountNameById = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );

  const accountItems = useMemo(
    () => [
      { label: "Cuenta", value: ALL_VALUE },
      ...accounts.map((account) => ({
        label: account.archivedAt ? `${account.name} (archivada)` : account.name,
        value: account.id,
      })),
    ],
    [accounts]
  );
  const categoryItems = useMemo(
    () => [
      { label: "Categoría", value: ALL_VALUE },
      ...categories.map((category) => ({
        label: category.archivedAt ? `${category.name} (archivada)` : category.name,
        value: category.id,
      })),
    ],
    [categories]
  );

  // Un único `.flatMap` + `.filter` (plan §15: no recorrer varias veces por
  // render) — reemplaza el patrón de `getFilteredTransactions()` de la
  // pantalla v1, que se llamaba dos veces por render (largo + map).
  const allLoadedTransactions = useMemo(
    () => transactionsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [transactionsQuery.data]
  );
  const visibleTransactions = useMemo(
    () => filterTransactionsBySearch(allLoadedTransactions, searchText, accountNameById, categoryNameById),
    [allLoadedTransactions, searchText, accountNameById, categoryNameById]
  );

  // S-05.7/anexo §8.4: "abrir el menú de una fila no activa el detalle de la
  // fila" implica que tocar la fila SÍ abre el detalle — editar ahora vive
  // un nivel más adentro, como acción del detalle (S-05.7), no directo
  // desde la lista (cambio frente a S-05.6, que enlazaba directo a editar
  // porque el detalle todavía no existía).
  const handleOpenDetail = useCallback(
    (transaction: FinanceTransaction) => {
      navigation.navigate("TransactionDetailV2", {
        transaction: serializeFinanceTransaction(transaction),
      });
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<FinanceTransaction>) => (
      <TransactionRow
        transaction={item}
        accountName={item.accountId ? accountNameById[item.accountId] : undefined}
        categoryName={item.categoryId ? categoryNameById[item.categoryId] : undefined}
        sourceAccountName={
          item.sourceAccountId ? accountNameById[item.sourceAccountId] : undefined
        }
        destinationAccountName={
          item.destinationAccountId ? accountNameById[item.destinationAccountId] : undefined
        }
        onPress={handleOpenDetail}
      />
    ),
    [accountNameById, categoryNameById, handleOpenDetail]
  );

  const handleEndReached = useCallback(() => {
    if (transactionsQuery.hasNextPage && !transactionsQuery.isFetchingNextPage) {
      transactionsQuery.fetchNextPage();
    }
  }, [transactionsQuery]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await transactionsQuery.refetch();
    setRefreshing(false);
  }, [transactionsQuery]);

  const loadError = accountsQuery.error ?? categoriesQuery.error ?? transactionsQuery.error;
  const hasNoData = allLoadedTransactions.length === 0;
  const isInitialLoading =
    (accountsQuery.isLoading || categoriesQuery.isLoading || transactionsQuery.isLoading) &&
    hasNoData &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = !!loadError && !offline && hasNoData;

  const hasActiveFilter = !!searchText.trim() || !!accountId || !!categoryId || period !== "all";

  const listHeader = (
    <FlexBox style={styles.filters}>
      <AppTextInput
        label="Buscar"
        placeholder="Comercio, nota, cuenta o categoría"
        value={searchText}
        onChangeText={setSearchText}
      />
      <FlexBox style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        <AppComboBox
          label="Periodo"
          value={period}
          items={TRANSACTION_PERIOD_OPTIONS}
          onSelect={(item) => setPeriod(item.value as TransactionPeriodPreset)}
          dropdownAlign="left"
        />
        <AppComboBox
          label="Cuenta"
          value={accountId}
          items={accountItems}
          onSelect={(item) => setAccountId(item.value)}
          dropdownAlign="left"
        />
        <AppComboBox
          label="Categoría"
          value={categoryId}
          items={categoryItems}
          onSelect={(item) => setCategoryId(item.value)}
          dropdownAlign="left"
        />
      </FlexBox>
      {offline && <OfflineBanner />}
    </FlexBox>
  );

  if (hasBlockingError) {
    return (
      <View style={styles.container}>
        <ErrorState
          message={message}
          onRetry={() => {
            accountsQuery.refetch();
            categoriesQuery.refetch();
            transactionsQuery.refetch();
          }}
        />
      </View>
    );
  }

  if (isInitialLoading) {
    return (
      <View style={styles.container}>
        <FlexBox style={{ gap: 16, marginTop: 16, paddingHorizontal: 16 }}>
          {[0, 1, 2, 3].map((i) => (
            <FlexBox key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Skeleton width={40} height={40} borderRadius={20} />
              <FlexBox style={{ flex: 1, gap: 8 }}>
                <Skeleton width="60%" height={14} />
                <Skeleton width="40%" height={12} />
              </FlexBox>
              <Skeleton width={60} height={16} />
            </FlexBox>
          ))}
        </FlexBox>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={visibleTransactions}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <FlexBox style={{ marginTop: 80, paddingHorizontal: 24 }}>
            <EmptyState
              icon="announcement"
              title={hasActiveFilter ? "Sin resultados" : "Aún no tienes movimientos."}
              description={
                hasActiveFilter
                  ? "Ningún movimiento coincide con la búsqueda o los filtros."
                  : "Registra un ingreso, gasto o transferencia."
              }
            />
          </FlexBox>
        }
        ListFooterComponent={
          transactionsQuery.isFetchingNextPage ? (
            <FlexBox style={{ paddingVertical: 16 }}>
              <Skeleton width="100%" height={14} />
            </FlexBox>
          ) : null
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary.medium]}
            progressBackgroundColor={colors.backgrounds.medium}
          />
        }
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        initialNumToRender={15}
        maxToRenderPerBatch={15}
        windowSize={10}
        removeClippedSubviews
        contentContainerStyle={styles.content}
      />
    </View>
  );
};

export default TransactionsListV2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  content: {
    paddingBottom: 32,
  },
  filters: {
    gap: 16,
    padding: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.backgrounds.medium,
  },
});
