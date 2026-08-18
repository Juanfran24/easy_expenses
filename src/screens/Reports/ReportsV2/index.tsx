import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";
import AppTopBar from "@/src/components/AppTopBar";
import BudgetCard from "@/src/components/BudgetCard";
import DonutChartHome, { PieChartDatum } from "@/src/components/DonutChartHome";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import { MetricCard } from "@/src/components/MetricCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import ReportTrendChart from "@/src/components/ReportTrendChart";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { formatMoney } from "@/src/domain/money";
import { useBudgets } from "@/src/features/budgets";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { buildPeriodOptions, resolveActivePeriodKey } from "@/src/features/period";
import { buildReportSummary } from "@/src/features/reports/buildReportSummary";
import { useActiveSpace } from "@/src/features/spaces";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useTransactions } from "@/src/features/transactions";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { classifyLoadError, Navigation } from "@/src/utils";

const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

const ReportsV2 = () => {
  const navigation = Navigation();
  const { activeSpace } = useActiveSpace();
  const transactionsQuery = useTransactions();
  const budgetsQuery = useBudgets();
  const categoriesQuery = useSpaceCategories();
  const storedPeriodKey = useStore((state) => state.periodKey);
  const setPeriodKey = useStore((state) => state.setPeriodKey);
  const [refreshing, setRefreshing] = useState(false);

  const transactions = useMemo(
    () => transactionsQuery.data ?? [],
    [transactionsQuery.data]
  );
  const budgets = useMemo(() => budgetsQuery.data ?? [], [budgetsQuery.data]);
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );
  const timezone = activeSpace?.space.timezone ?? FALLBACK_TIMEZONE;
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const now = new Date();
  const periodKey = resolveActivePeriodKey(storedPeriodKey, timezone, now);
  const reportSummary = buildReportSummary({
    periodKey,
    timezone,
    now,
    transactions,
    budgets,
    categories,
  });

  const loadError =
    transactionsQuery.error ?? budgetsQuery.error ?? categoriesQuery.error;
  const hasNoData = transactions.length === 0 && budgets.length === 0;
  const isInitialLoading =
    (transactionsQuery.isLoading ||
      budgetsQuery.isLoading ||
      categoriesQuery.isLoading) &&
    hasNoData &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = !!loadError && !offline && hasNoData;
  const offlineWithoutData = offline && hasNoData;

  const refetchAll = useCallback(async () => {
    await Promise.all([
      transactionsQuery.refetch(),
      budgetsQuery.refetch(),
      categoriesQuery.refetch(),
    ]);
  }, [transactionsQuery, budgetsQuery, categoriesQuery]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const navigateToExpenses = useCallback(
    (filters: { categoryId?: string; costNature?: "fixed" | "variable" }) => {
      navigation.navigate("TransactionsListV2", {
        ...filters,
        period: "thisMonth",
        type: "expense",
        status: "posted",
      });
    },
    [navigation]
  );

  const delta = (amountMinor: number) => ({
    label: `${amountMinor >= 0 ? "+" : ""}${formatMoney(
      amountMinor,
      currency
    )} frente al mes anterior`,
    tone: amountMinor >= 0 ? ("positive" as const) : ("negative" as const),
  });

  const donutData: PieChartDatum[] =
    reportSummary.categoryBreakdown.length > 0
      ? reportSummary.categoryBreakdown.map((entry) => ({
          type: entry.categoryName,
          mount: entry.amountMinor,
          value: entry.amountMinor,
          color: entry.color,
        }))
      : [{ value: 100, color: color.textMuted, type: "nodata", mount: 0 }];

  let body: React.ReactNode;
  if (hasBlockingError) {
    body = <ErrorState message={message} onRetry={refetchAll} />;
  } else if (isInitialLoading) {
    body = (
      <FlexBox style={styles.skeletonList}>
        <Skeleton width="45%" height={24} borderRadius={12} />
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} width="100%" height={140} borderRadius={12} />
        ))}
      </FlexBox>
    );
  } else if (offlineWithoutData) {
    body = (
      <>
        <OfflineBanner />
        <EmptyState
          icon="cloud-off"
          title="Sin datos guardados en este dispositivo."
          description="Conéctate para cargar tus reportes."
        />
      </>
    );
  } else {
    body = (
      <>
        <View style={styles.card}>
          <Typography.TitleSmall>Resumen</Typography.TitleSmall>
          <View style={styles.metricsGrid}>
            <MetricCard
              style={styles.metricCard}
              label="Ingresos"
              value={formatMoney(reportSummary.flow.current.incomeMinor, currency)}
              valueColor={color.positive}
              delta={delta(reportSummary.flow.incomeDeltaMinor)}
            />
            <MetricCard
              style={styles.metricCard}
              label="Gastos"
              value={formatMoney(reportSummary.flow.current.expenseMinor, currency)}
              valueColor={color.negative}
              delta={delta(reportSummary.flow.expenseDeltaMinor)}
            />
            <MetricCard
              style={styles.metricCard}
              label="Neto"
              value={formatMoney(reportSummary.flow.current.netMinor, currency)}
              delta={delta(reportSummary.flow.netDeltaMinor)}
            />
            <MetricCard
              style={styles.metricCard}
              label="Tasa de ahorro"
              value={
                reportSummary.flow.current.savingsRate === null
                  ? "Sin ingresos"
                  : `${reportSummary.flow.current.savingsRate}%`
              }
            />
          </View>
        </View>

        <View style={styles.card}>
          <Typography.TitleSmall>Tendencia mensual</Typography.TitleSmall>
          <ReportTrendChart data={reportSummary.trend} currency={currency} />
        </View>

        <View style={styles.card}>
          <Typography.TitleSmall>Gasto por categoría</Typography.TitleSmall>
          <DonutChartHome data={donutData} />
          {reportSummary.categoryBreakdown.length > 0 ? (
            <View style={styles.rows}>
              {reportSummary.categoryBreakdown.map((entry) => {
                const row = (
                  <>
                    <View style={styles.categoryIdentity}>
                      <View
                        style={[styles.categoryDot, { backgroundColor: entry.color }]}
                      />
                      <Typography.BodyMedium styles={styles.rowLabel}>
                        {entry.categoryName}
                      </Typography.BodyMedium>
                    </View>
                    <View style={styles.rowAmounts}>
                      <Typography.BodyMedium>
                        {formatMoney(entry.amountMinor, currency)}
                      </Typography.BodyMedium>
                      <Typography.Caption styles={{ color: color.textMuted }}>
                        {entry.percentOfExpense === null
                          ? "Sin porcentaje"
                          : `${entry.percentOfExpense}%`}
                      </Typography.Caption>
                    </View>
                  </>
                );
                const accessibilityLabel = `${entry.categoryName}, ${formatMoney(
                  entry.amountMinor,
                  currency
                )}, ${entry.percentOfExpense ?? 0}% del gasto`;

                return entry.categoryId === "uncategorized" ? (
                  <View
                    key={entry.categoryId}
                    style={styles.categoryRow}
                    accessible
                    accessibilityLabel={accessibilityLabel}
                  >
                    {row}
                  </View>
                ) : (
                  <Pressable
                    key={entry.categoryId}
                    style={({ pressed }) => [
                      styles.categoryRow,
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      navigateToExpenses({ categoryId: entry.categoryId })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={accessibilityLabel}
                    accessibilityHint="Ver movimientos de esta categoría"
                  >
                    {row}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Typography.TitleSmall>Fijo/recurrente vs variable</Typography.TitleSmall>
          <View style={styles.metricsGrid}>
            <MetricCard
              style={styles.metricCard}
              label="Fijo"
              value={formatMoney(reportSummary.costNature.fixedMinor, currency)}
              onPress={() => navigateToExpenses({ costNature: "fixed" })}
            />
            <MetricCard
              style={styles.metricCard}
              label="Variable"
              value={formatMoney(reportSummary.costNature.variableMinor, currency)}
              onPress={() => navigateToExpenses({ costNature: "variable" })}
            />
            {reportSummary.costNature.uncategorizedMinor > 0 ? (
              <MetricCard
                style={styles.metricCard}
                label="Sin clasificar"
                value={formatMoney(
                  reportSummary.costNature.uncategorizedMinor,
                  currency
                )}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <Typography.TitleSmall>Presupuesto planeado vs real</Typography.TitleSmall>
          {reportSummary.budgetComparison.length === 0 ? (
            <Typography.BodyMedium styles={{ color: color.textMuted }}>
              Aún no hay presupuestos para este período.
            </Typography.BodyMedium>
          ) : (
            <View style={styles.rows}>
              {reportSummary.budgetComparison.map((entry) => (
                <BudgetCard
                  key={entry.budget.id}
                  title={entry.categoryName}
                  progress={entry.progress}
                  limitMinor={entry.budget.limitMinor}
                  currency={currency}
                  onPress={() =>
                    navigateToExpenses({
                      categoryId:
                        entry.budget.scope === "category"
                          ? entry.budget.categoryId
                          : undefined,
                    })
                  }
                />
              ))}
            </View>
          )}
        </View>
      </>
    );
  }

  return (
    <ScreenScaffold
      scroll
      contentContainerStyle={styles.content}
      refreshControl={
        isInitialLoading ? undefined : (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[color.brand]}
            progressBackgroundColor={color.surface}
          />
        )
      }
    >
      <AppTopBar title="Reportes" activeSpaceSlot={<SpaceSwitcher />} />
      {!hasBlockingError && !isInitialLoading && !offlineWithoutData ? (
        <SelectField
          label="Período"
          value={periodKey}
          options={buildPeriodOptions(timezone, now)}
          onChange={setPeriodKey}
          testID="reports-period-select"
        />
      ) : null}
      {offline && !offlineWithoutData ? <OfflineBanner /> : null}
      {body}
    </ScreenScaffold>
  );
};

export default ReportsV2;

const styles = StyleSheet.create({
  content: {
    gap: spacing[24],
    paddingBottom: spacing[48],
  },
  skeletonList: {
    gap: spacing[16],
  },
  card: {
    gap: spacing[16],
    padding: spacing[16],
    backgroundColor: color.surface,
    borderRadius: radius.surface,
    borderCurve: "continuous",
  },
  section: {
    gap: spacing[16],
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[12],
  },
  metricCard: {
    minWidth: "45%",
    flexGrow: 1,
  },
  rows: {
    gap: spacing[12],
  },
  categoryRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[16],
    paddingVertical: spacing[8],
  },
  categoryIdentity: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[8],
  },
  categoryDot: {
    width: spacing[12],
    height: spacing[12],
    borderRadius: radius.full,
  },
  rowLabel: {
    flexShrink: 1,
  },
  rowAmounts: {
    alignItems: "flex-end",
    gap: spacing[4],
  },
  pressed: {
    opacity: 0.7,
  },
});
