import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FilterChip } from "@/src/components/FilterChip";
import OfflineBanner from "@/src/components/OfflineBanner";
import ReportTrendChart, { reportMetricLabels, type ReportMetric } from "@/src/components/ReportTrendChart";
import { monthLabel } from "@/src/components/ReportTrendChart/monthLabel";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useBudgets } from "@/src/features/budgets";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { previousPeriodKey } from "@/src/features/home/buildDashboard";
import { buildPeriodOptions, resolveActivePeriodKey } from "@/src/features/period";
import { buildReportSummary } from "@/src/features/reports/buildReportSummary";
import { useUserSpaces } from "@/src/features/spaces";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import { useTransactions } from "@/src/features/transactions";
import { darkTheme } from "@/src/shared/theme/semantic";
import { useStore } from "@/src/store";
import { classifyLoadError, dateKeyInTimeZone, Navigation } from "@/src/utils";
import { BudgetCheck, SpendingBreakdown } from "./ReportBreakdown";
import { FlowHero } from "./FlowHero";
import { accessDenied, useReportAccess } from "./useReportAccess";

const { colors } = darkTheme;
const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const metrics: ReportMetric[] = ["compare", "income", "expense", "net"];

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
  const [metric, setMetric] = useState<ReportMetric>("compare");
  const [preview, setPreview] = useState<{ windowKey: string; periodKey: string }>();
  const transactions = transactionsQuery.data;
  const budgets = budgetsQuery.data;
  const categories = categoriesQuery.data;
  const timezone = activeSpace?.space.timezone ?? FALLBACK_TIMEZONE;
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  // Budget pacing uses the civil DAY in the space, not the time of day.
  const civilDay = dateKeyInTimeZone(new Date(), timezone);
  const clock = useMemo(() => ({ civilDay, timezone, now: new Date() }), [civilDay, timezone]);
  const { now } = clock;
  const anchor = resolveActivePeriodKey(storedPeriodKey, timezone, now);
  const windowKey = `${activeSpace?.space.id ?? ""}:${anchor}`;
  const periodKey = preview?.windowKey === windowKey ? preview.periodKey : anchor;
  const periodOptions = buildPeriodOptions(timezone, now);
  const anchorOptions = periodOptions.some((option) => option.value === anchor)
    ? periodOptions
    : [{ label: monthLabel(anchor), value: anchor }, ...periodOptions];
  const activeMonth = monthLabel(periodKey);
  const currentPeriod = resolveActivePeriodKey(null, timezone, now);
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
  const anchorReport = useMemo(() => inputs && buildReportSummary({ ...inputs, periodKey: anchor }), [inputs, anchor]);
  const report = useMemo(() => !inputs || periodKey === anchor ? anchorReport : buildReportSummary({ ...inputs, periodKey, trendMonths: 0 }), [inputs, periodKey, anchor, anchorReport]);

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
    body = <View style={styles.sections}><Skeleton width="100%" height={300} borderRadius={24} /><Skeleton width="100%" height={100} borderRadius={16} /></View>;
  } else if (offlineWithoutData) {
    body = <><OfflineBanner /><EmptyState icon="cloud-off" title="No hay un reporte completo guardado para este espacio." description="Conéctate para cargar tus reportes." /></>;
  } else if (report && anchorReport) {
    const { current } = report.flow;
    const trend = anchorReport.trend;
    const hasTrend = trend.some((point) => point.expenseMinor > 0 || point.incomeMinor > 0);
    body = (
      <>
        <FlowHero month={activeMonth} currency={currency} flow={report.flow} />
        {hasTrend && !current.incomeMinor && !current.expenseMinor ? <Typography.BodyMedium styles={styles.secondary}>Sin ingresos ni gastos confirmados en este mes.</Typography.BodyMedium> : null}
        {hasTrend ? (
          <View style={styles.studio}>
            <Typography.TitleMedium accessibilityRole="header">{metric === "compare" ? "Ingresos vs. gastos" : reportMetricLabels[metric]}</Typography.TitleMedium>
            <View style={styles.metrics}>
              {metrics.map((key) => <FilterChip key={key} appearance="subtle" label={reportMetricLabels[key]} selected={key === metric} onPress={() => setMetric(key)} />)}
            </View>
            <ReportTrendChart
              data={trend}
              metric={metric}
              currency={currency}
              selectedKey={periodKey}
              onMonthPress={(point) => setPreview({ windowKey, periodKey: point.periodKey })}
            />
          </View>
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
          <SpendingBreakdown key={`${windowKey}:${periodKey}`} report={report} currency={currency} onDrillDown={navigateToExpenses} />
          <BudgetCheck entries={report.budgetComparison} onPlan={openPlan} onDrillDown={navigateToExpenses} />
          <Typography.Caption styles={styles.secondary}>
            Solo se incluyen ingresos y gastos confirmados. La tasa de ahorro no representa aportes a metas.
          </Typography.Caption>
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
        <Typography.Display accessibilityRole="header">Reportes</Typography.Display>
        {!hasBlockingError && !isInitialLoading && !offlineWithoutData ? (
          <View style={styles.period}>
            <Typography.Caption styles={styles.secondary}>Evolución hasta</Typography.Caption>
            <SelectField compact wrapValue label="Último mes de la evolución" value={anchor} options={anchorOptions} onChange={(key) => { setPreview(undefined); setPeriodKey(key); }} testID="reports-period-select" />
          </View>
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
  period: { maxWidth: "100%", alignItems: "flex-start" },
  studio: { backgroundColor: colors.surfaceCard, borderRadius: 24, padding: 16, gap: 14 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  secondary: { color: colors.textSecondary },
  accent: { color: colors.brandText },
  sections: { gap: 28 },
  action: { alignSelf: "flex-start", minHeight: 48, justifyContent: "center" },
  pressed: { opacity: 0.65 },
});
