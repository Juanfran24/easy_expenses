import React, { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { PlanSectionIntro } from "@/src/components/PlanSectionIntro";
import { PlanAddButton, planAddListPadding } from "../PlanAddButton";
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
import { classifyLoadError, Navigation } from "@/src/utils";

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
        <FlexBox style={styles.skeletons}>
          <Skeleton width="50%" height={spacing[24]} />
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} width="100%" height={150} borderRadius={radius.surface} />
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
      <PlanSectionIntro description="Consulta cuánto llevas gastado frente al límite de cada mes." />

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

      {hasNoData ? (
        <EmptyState
          icon="account-balance-wallet"
          title="Aún no tienes presupuestos para este mes."
          description={canCreate ? "Agrega uno para seguir tus límites de gasto." : undefined}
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
    {canCreate && activeSpace ? (
      <PlanAddButton
        section="budgets"
        onPress={() => navigation.navigate("CreateBudget", {
          initialMonth: { spaceId: activeSpace.id, periodKey: currentPeriodKey },
        })}
      />
    ) : null}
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
