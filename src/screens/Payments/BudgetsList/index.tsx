import React, { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { AppButton } from "@/src/components/AppButton";
import BudgetCard from "@/src/components/BudgetCard";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import OfflineBanner from "@/src/components/OfflineBanner";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { calculateBudgetProgress, useBudgets } from "@/src/features/budgets";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { buildPeriodOptions, resolveActivePeriodKey } from "@/src/features/period";
import { useUserSpaces } from "@/src/features/spaces";
import { useTransactions } from "@/src/features/transactions";
import { serializeBudget } from "@/src/models/Budget";
import { useStore } from "@/src/store";
import { classifyLoadError, Navigation } from "@/src/utils";

// Primer render antes de que useUserSpaces resuelva. Igual que BillsListV2,
// el contenido espera la query, por lo que este valor solo es de arranque.
const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

const BudgetsList = ({ initialMonth }: { initialMonth?: { spaceId: string; periodKey: string } } = {}) => {
  const navigation = Navigation();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const storedPeriodKey = useStore((state) => state.periodKey);
  const setPeriodKey = useStore((state) => state.setPeriodKey);
  const [preview, setPreview] = useState(initialMonth);
  const [refreshing, setRefreshing] = useState(false);

  const userSpacesQuery = useUserSpaces();
  const budgetsQuery = useBudgets();
  const transactionsQuery = useTransactions();
  const categoriesQuery = useSpaceCategories();

  const activeSpace = userSpacesQuery.data?.find(
    (entry) => entry.space.id === activeSpaceId
  )?.space;
  const timezone = activeSpace?.timezone ?? FALLBACK_TIMEZONE;
  const currency = activeSpace?.baseCurrency ?? "COP";
  const now = new Date();
  const currentPeriodKey = resolveActivePeriodKey(preview?.spaceId === activeSpaceId ? preview?.periodKey ?? storedPeriodKey : storedPeriodKey, timezone, now);

  const budgets = useMemo(() => budgetsQuery.data ?? [], [budgetsQuery.data]);
  const transactions = useMemo(
    () => transactionsQuery.data ?? [],
    [transactionsQuery.data]
  );
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const currentPeriodBudgets = budgets.filter(
    (budget) => budget.periodKey === currentPeriodKey
  );
  const totalBudget =
    currentPeriodBudgets.find((budget) => budget.scope === "total") ?? null;
  const categoryBudgets = currentPeriodBudgets.filter(
    (budget) => budget.scope === "category"
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );

  const loadError =
    userSpacesQuery.error ??
    budgetsQuery.error ??
    transactionsQuery.error ??
    categoriesQuery.error;
  const hasNoData = currentPeriodBudgets.length === 0;
  const isInitialLoading =
    (userSpacesQuery.isLoading ||
      budgetsQuery.isLoading ||
      transactionsQuery.isLoading ||
      categoriesQuery.isLoading) &&
    hasNoData &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = !!loadError && !offline && hasNoData;

  const refetchAll = useCallback(async () => {
    await Promise.all([
      userSpacesQuery.refetch(),
      budgetsQuery.refetch(),
      transactionsQuery.refetch(),
      categoriesQuery.refetch(),
    ]);
  }, [userSpacesQuery, budgetsQuery, transactionsQuery, categoriesQuery]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  if (hasBlockingError) {
    return (
      <View style={styles.container}>
        <ErrorState message={message} onRetry={refetchAll} />
      </View>
    );
  }

  if (isInitialLoading) {
    return (
      <View style={styles.container}>
        <FlexBox style={{ gap: 16, padding: 24 }}>
          <Skeleton width="50%" height={24} />
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} width="100%" height={150} borderRadius={12} />
          ))}
        </FlexBox>
      </View>
    );
  }

  const renderBudget = (budget: (typeof currentPeriodBudgets)[number], title: string) => (
    <BudgetCard
      key={budget.id}
      title={title}
      progress={calculateBudgetProgress(budget, transactions, { timezone })}
      limitMinor={budget.limitMinor}
      currency={currency}
      // Limitación heredada de S-05.6: `thisMonth` se resuelve con la zona
      // del dispositivo, no con la del espacio. Corregir ese selector queda
      // fuera de S-08.3; aquí se conserva el preset exigido por el drill-down.
      onPress={() =>
        navigation.navigate("TransactionsListV2", {
          categoryId: budget.scope === "category" ? budget.categoryId : undefined,
          period: "thisMonth",
          type: "expense",
          status: "posted",
        })
      }
      onEditPress={() =>
        navigation.navigate("CreateBudget", { budget: serializeBudget(budget) })
      }
    />
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[colors.primary.medium]}
          progressBackgroundColor={colors.backgrounds.medium}
        />
      }
    >
      <FlexBox style={styles.header}>
        <Typography.H5.SemiBold>Presupuestos</Typography.H5.SemiBold>
        <AppButton
          variant="secondary"
          title="Agregar presupuesto"
          onPress={() => navigation.navigate("CreateBudget", undefined)}
        />
      </FlexBox>

      <View style={styles.periodSelector}>
        <SelectField
          label="Periodo"
          value={currentPeriodKey}
          options={buildPeriodOptions(timezone, now)}
          onChange={(next) => { setPreview(undefined); setPeriodKey(next); }}
          testID="budgets-period-select"
        />
      </View>

      {offline ? (
        <View style={styles.offlineBanner}>
          <OfflineBanner />
        </View>
      ) : null}

      {hasNoData ? (
        <EmptyState
          icon="account-balance-wallet"
          title="Aún no tienes presupuestos para este mes."
          description="Agrega uno para seguir tus límites de gasto."
        />
      ) : (
        <FlexBox style={styles.list}>
          {totalBudget ? renderBudget(totalBudget, "Total") : null}
          {categoryBudgets.map((budget) =>
            renderBudget(
              budget,
              budget.categoryId ? categoryNameById[budget.categoryId] ?? "Categoría" : "Categoría"
            )
          )}
        </FlexBox>
      )}
    </ScrollView>
  );
};

export default BudgetsList;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 110,
  },
  offlineBanner: {
    marginTop: 16,
  },
  periodSelector: {
    marginTop: 24,
  },
  list: {
    gap: 12,
    marginTop: 24,
  },
});
