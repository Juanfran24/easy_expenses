import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import ReportTrendChart from "@/src/components/ReportTrendChart";
import Skeleton from "@/src/components/Skeleton";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useBudgets } from "@/src/features/budgets";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { previousPeriodKey } from "@/src/features/home/buildDashboard";
import { resolveActivePeriodKey } from "@/src/features/period";
import { buildReportSummary } from "@/src/features/reports/buildReportSummary";
import { useUserSpaces } from "@/src/features/spaces";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import { useTransactions } from "@/src/features/transactions";
import { darkTheme } from "@/src/shared/theme/semantic";
import { useStore } from "@/src/store";
import { classifyLoadError, dateKeyInTimeZone, Navigation, periodKeyInTimeZone } from "@/src/utils";
import { BudgetCheck, SpendingBreakdown } from "./ReportBreakdown";
import { FlowHero } from "./FlowHero";
import { MonthStepper } from "./MonthStepper";
import { accessDenied, useReportAccess } from "./useReportAccess";

const { colors } = darkTheme;
const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const TREND_MONTHS = 6;
const shiftMonth = (periodKey: string, offset: number) => {
  const [year, month] = periodKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
};

export default function ReportsV2() {
  const navigation = Navigation();
  const { user } = useAuth();
  const spacesQuery = useUserSpaces();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const activeSpace = spacesQuery.data?.find(({ space }) => space.id === activeSpaceId);
  const transactionsQuery = useTransactions();
  const budgetsQuery = useBudgets();
  const categoriesQuery = useSpaceCategories();
  const storedPeriodKey = useStore((state) => state.periodKey);
  const setPeriodKey = useStore((state) => state.setPeriodKey);
  const [refreshing, setRefreshing] = useState(false);
  const [chart, setChart] = useState<{ spaceId: string; lastMonth: string }>();
  const transactions = transactionsQuery.data;
  const budgets = budgetsQuery.data;
  const categories = categoriesQuery.data;
  const timezone = activeSpace?.space.timezone ?? FALLBACK_TIMEZONE;
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  // Budget pacing uses the civil DAY in the space, not the time of day.
  const civilDay = dateKeyInTimeZone(new Date(), timezone);
  const clock = useMemo(() => ({ civilDay, timezone, now: new Date() }), [civilDay, timezone]);
  const { now } = clock;
  const currentPeriod = resolveActivePeriodKey(null, timezone, now);
  // Inicio can choose future months; a report of them would always be empty.
  const storedMonth = resolveActivePeriodKey(storedPeriodKey, timezone, now);
  const periodKey = storedMonth > currentPeriod ? currentPeriod : storedMonth;
  // The chart stays still while the chosen month is in it. Going further back moves
  // it just enough, with that month at the start.
  const inWindow = (lastMonth: string) => periodKey <= lastMonth && periodKey > shiftMonth(lastMonth, -TREND_MONTHS);
  const lastChartMonth = chart && chart.spaceId === activeSpaceId && inWindow(chart.lastMonth) ? chart.lastMonth
    : inWindow(currentPeriod) ? currentPeriod : shiftMonth(periodKey, TREND_MONTHS - 1);
  const oldestMonth = useMemo(() => (transactions ?? []).reduce((oldest, { occurredAt }) => {
    const month = periodKeyInTimeZone(occurredAt, timezone);
    return month < oldest ? month : oldest;
  }, shiftMonth(currentPeriod, 1 - TREND_MONTHS)), [transactions, timezone, currentPeriod]);
  const selectMonth = (month: string) => {
    if (activeSpaceId) setChart({ spaceId: activeSpaceId, lastMonth: lastChartMonth });
    // Without a stored month the app follows the calendar when the month changes.
    setPeriodKey(month === currentPeriod ? null : month);
  };
  // The existing movement detail supports these two periods, not arbitrary months.
  const detailPeriod = periodKey === currentPeriod ? "thisMonth" : periodKey === previousPeriodKey(currentPeriod) ? "lastMonth" : null;
  const sources = [spacesQuery, transactionsQuery, budgetsQuery, categoriesQuery];
  const missingMembership = spacesQuery.data !== undefined && !spacesQuery.isPlaceholderData && !activeSpace;
  // A manual cache update publishes the verified data but leaves the last
  // retry's failureReason in React Query when the fetch is idle.
  const denial = sources.some(({ error, failureReason, fetchStatus }) =>
    accessDenied(error) || (fetchStatus !== "idle" && accessDenied(failureReason))
  );
  const { blocked: denied, confirmFromServer } = useReportAccess(user, activeSpaceId, denial || (!!activeSpaceId && missingMembership));
  const errors = sources.flatMap(({ error }) => error ? [classifyLoadError(error)] : []);
  const loadError = errors.find((error) => !error.offline) ?? errors[0];
  const missingSource = !activeSpace || sources.some((query) => query.data === undefined || query.isPlaceholderData);
  const { offline, message } = loadError ?? { offline: false, message: "" };
  const hasBlockingError = denied || missingMembership || (!!loadError && !offline && missingSource);
  const isInitialLoading = !hasBlockingError && missingSource && !loadError;
  const offlineWithoutData = offline && missingSource;

  const ready = !missingSource && !denied;
  const inputs = useMemo(() => ready && transactions && budgets && categories
    ? { timezone: clock.timezone, now: clock.now, transactions, budgets, categories }
    : null, [ready, clock, transactions, budgets, categories]);
  const trend = useMemo(() => inputs && buildReportSummary({ ...inputs, periodKey: lastChartMonth, trendMonths: TREND_MONTHS }).trend, [inputs, lastChartMonth]);
  const report = useMemo(() => inputs && buildReportSummary({ ...inputs, periodKey, trendMonths: 0 }), [inputs, periodKey]);

  const refetchAll = useCallback(async () => {
    if (denied && activeSpaceId) {
      await confirmFromServer();
      return;
    }
    await Promise.all([
      ...(spacesQuery.error || !activeSpace ? [spacesQuery.refetch()] : []),
      ...(activeSpaceId ? [transactionsQuery.refetch(), budgetsQuery.refetch(), categoriesQuery.refetch()] : []),
    ]);
  }, [denied, confirmFromServer, transactionsQuery, budgetsQuery, categoriesQuery, spacesQuery, activeSpaceId, activeSpace]);
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await refetchAll(); } finally { setRefreshing(false); }
  }, [refetchAll]);
  const navigateToExpenses = detailPeriod ? (filters: { categoryId?: string; costNature?: "fixed" | "variable" }) => {
    navigation.navigate("TransactionsListV2", { ...filters, period: detailPeriod, reportMonth: { periodKey, timezone }, type: "expense", status: "posted" });
  } : undefined;
  const openPlan = () => {
    navigation.navigate("Home", { screen: "Plan", params: { section: "budgets", budgetPreview: activeSpace ? { spaceId: activeSpace.space.id, periodKey } : undefined } });
  };

  const canRegister = !!activeSpace && activeSpace.role !== "viewer";

  let body: React.ReactNode;
  if (hasBlockingError) {
    body = <ErrorState message={denied || missingMembership ? "No pudimos confirmar tu acceso a este reporte." : message} onRetry={refetchAll} />;
  } else if (isInitialLoading) {
    body = <View style={styles.sections}><Skeleton width="100%" height={300} borderRadius={16} /><Skeleton width="100%" height={100} borderRadius={16} /></View>;
  } else if (offlineWithoutData) {
    body = <><OfflineBanner /><EmptyState icon="cloud-off" title="No hay un reporte completo guardado para este espacio." description="Conéctate para cargar tus reportes." /></>;
  } else if (report && trend) {
    const hasTrend = trend.some((point) => point.expenseMinor > 0 || point.incomeMinor > 0);
    body = (
      <>
        {hasTrend ? (
          <FlowHero periodKey={periodKey} currentYear={currentPeriod.slice(0, 4)} currency={currency} flow={report.flow}>
            <ReportTrendChart data={trend} currency={currency} selectedKey={periodKey} onMonthPress={(point) => selectMonth(point.periodKey)} />
          </FlowHero>
        ) : (
          <View style={styles.studio}>
            <MaterialIcons name="insert-chart-outlined" size={28} color={colors.brandText} importantForAccessibility="no" />
            <Typography.TitleSmall>Sin ingresos ni gastos en estos seis meses</Typography.TitleSmall>
            <Typography.BodyMedium styles={styles.secondary}>Prueba con otro periodo. Las transferencias no cuentan como ingresos ni gastos.</Typography.BodyMedium>
            {canRegister ? (
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate("CreateTransactionV2", undefined)} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                <Typography.LabelLarge styles={styles.accent}>Registrar movimiento</Typography.LabelLarge>
              </Pressable>
            ) : null}
          </View>
        )}
        <View style={styles.sections}>
          <SpendingBreakdown key={`${activeSpaceId}:${periodKey}`} report={report} currency={currency} onDrillDown={navigateToExpenses} />
          <BudgetCheck periodKey={periodKey} entries={report.budgetComparison} onPlan={openPlan} onDrillDown={navigateToExpenses} />
        </View>
      </>
    );
  }

  // The shared space switcher also contains cached names and actions.
  const Frame = denied || missingMembership ? ScreenScaffold : SpaceScreen;
  return (
    <Frame
      scroll
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      style={{ backgroundColor: colors.surfaceBase }}
      refreshControl={isInitialLoading ? undefined : <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.brandPrimary]} progressBackgroundColor={colors.surfaceCard} />}
    >
      <View style={styles.heading}>
        <Typography.Display accessibilityRole="header" styles={{ flexShrink: 1 }}>Reportes</Typography.Display>
        {!hasBlockingError && !isInitialLoading && !offlineWithoutData ? (
          <MonthStepper
            periodKey={periodKey}
            onPrevious={periodKey > oldestMonth ? () => selectMonth(previousPeriodKey(periodKey)) : undefined}
            onNext={periodKey < currentPeriod ? () => selectMonth(shiftMonth(periodKey, 1)) : undefined}
          />
        ) : null}
      </View>
      {offline && !hasBlockingError && !offlineWithoutData ? <OfflineBanner /> : null}
      {loadError && !offline && !hasBlockingError ? <ErrorState message={message} onRetry={refetchAll} /> : null}
      {body}
    </Frame>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 100, gap: 20 },
  heading: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 },
  studio: { backgroundColor: colors.surfaceCard, borderRadius: 16, padding: 16, gap: 12 },
  secondary: { color: colors.textSecondary },
  accent: { color: colors.brandText },
  sections: { gap: 28 },
  action: { alignSelf: "flex-start", minHeight: 48, justifyContent: "center" },
  pressed: { opacity: 0.65 },
});
