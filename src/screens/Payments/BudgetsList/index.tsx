import React, { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { PlanAddButton, planAddListPadding } from "../PlanAddButton";
import { PlanEmptyState } from "../PlanEmptyState";
import BudgetCard from "@/src/components/BudgetCard";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import OfflineBanner from "@/src/components/OfflineBanner";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import { darkTheme } from "@/src/shared/theme/semantic";
import { calculateBudgetProgress, useBudgets } from "@/src/features/budgets";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { buildPeriodOptions, resolveActivePeriodKey } from "@/src/features/period";
import { useUserSpaces } from "@/src/features/spaces";
import { useTransactions } from "@/src/features/transactions";
import { serializeBudget } from "@/src/models/Budget";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { summarizeLoad, Navigation } from "@/src/utils";

// Primer render antes de que useUserSpaces resuelva. Igual que BillsListV2,
// el contenido espera la query, por lo que este valor solo es de arranque.
const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

const BudgetsList = ({ canCreate = true, initialMonth }: { canCreate?: boolean; initialMonth?: { spaceId: string; periodKey: string } }) => {
  const navigation = Navigation();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const [selection, setSelection] = useState<{ spaceId: string | null; periodKey: string } | undefined>(initialMonth);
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
  const options = buildPeriodOptions(timezone, now);
  const currentPeriodKey = resolveActivePeriodKey(
    selection && selection.spaceId === activeSpaceId && options.some(({ value }) => value === selection.periodKey) ? selection.periodKey : null,
    timezone,
    now,
  );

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
  const categoryById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category])),
    [categories]
  );

  const hasNoData = currentPeriodBudgets.length === 0;
  const { blockingMessage, isInitialLoading, offline } = summarizeLoad([
    userSpacesQuery,
    budgetsQuery,
    transactionsQuery,
    categoriesQuery,
  ]);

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

  if (blockingMessage) {
    return (
      <View style={styles.container}>
        <ErrorState message={blockingMessage} onRetry={refetchAll} />
      </View>
    );
  }

  if (isInitialLoading) {
    return (
      <View style={styles.container}>
        <FlexBox style={styles.skeletons}>
          <Skeleton width="50%" height={spacing[24]} />
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} width="100%" height={150} borderRadius={radius.surface} />
          ))}
        </FlexBox>
      </View>
    );
  }

  const renderBudget = (budget: (typeof currentPeriodBudgets)[number], title: string, icon: string) => (
    <BudgetCard
      key={budget.id}
      title={title}
      icon={icon}
      progress={calculateBudgetProgress(budget, transactions, { timezone })}
      limitMinor={budget.limitMinor}
      currency={currency}
      onPress={activeSpace ? () =>
        navigation.navigate("TransactionsListV2", {
          categoryId: budget.scope === "category" ? budget.categoryId : undefined,
          budgetMonth: { periodKey: budget.periodKey, timezone: activeSpace.timezone },
          type: "expense",
          status: "posted",
        })
        : undefined}
      onEditPress={canCreate ? () =>
        navigation.navigate("CreateBudget", { budget: serializeBudget(budget) })
        : undefined}
    />
  );

  const createBudget = canCreate && activeSpace ? () =>
    navigation.navigate("CreateBudget", {
      initialMonth: { spaceId: activeSpace.id, periodKey: currentPeriodKey },
    })
    : undefined;
  const isFirstBudget = budgets.length === 0;

  return (
    <>
    <ScrollView
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[darkTheme.colors.brandPrimary]}
          progressBackgroundColor={darkTheme.colors.surfaceCard}
        />
      }
    >
      {offline ? <OfflineBanner /> : null}

      <View style={styles.periodSelector}>
        <SelectField
          compact
          label="Periodo"
          value={currentPeriodKey}
          options={options}
          onChange={(periodKey) => setSelection({ spaceId: activeSpaceId, periodKey })}
          testID="budgets-period-select"
        />
      </View>

      {isFirstBudget && createBudget ? (
        <PlanEmptyState
          icon="tune"
          title="Ponle un límite a tus gastos"
          description="Decide cuánto gastar en el mes, en total o por categoría. Verás cuánto llevas y cuánto te queda."
          actionLabel="Crear presupuesto"
          onAction={createBudget}
        />
      ) : hasNoData ? (
        <EmptyState
          icon="account-balance-wallet"
          title="Aún no tienes presupuestos para este mes."
          description={canCreate ? "Agrega uno para seguir tus límites de gasto." : undefined}
        />
      ) : (
        <FlexBox style={styles.list}>
          {totalBudget ? renderBudget(totalBudget, "Todos los gastos", "account-balance-wallet") : null}
          {categoryBudgets.map((budget) => {
            const category = categoryById[budget.categoryId ?? ""];
            return renderBudget(budget, category?.name ?? "Categoría", category?.icon ?? "category");
          })}
        </FlexBox>
      )}
    </ScrollView>
    {createBudget && !isFirstBudget ? <PlanAddButton section="budgets" onPress={createBudget} /> : null}
    </>
  );
};

export default BudgetsList;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 0,
    paddingTop: spacing[8],
    paddingBottom: planAddListPadding,
  },
  skeletons: {
    gap: spacing[16],
    padding: spacing[24],
  },
  periodSelector: {
    paddingTop: spacing[8],
  },
  list: {
    gap: spacing[10],
    marginTop: spacing[8],
  },
});
