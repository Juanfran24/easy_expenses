import React, { useCallback, useMemo, useState } from "react";
import { Alert, RefreshControl, StyleSheet, View } from "react-native";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { AttentionCard } from "@/src/components/AttentionCard";
import BillCard from "@/src/components/BillCard";
import BudgetCard from "@/src/components/BudgetCard";
import GoalCard from "@/src/components/GoalCard";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import SpeedFabView from "@/src/components/FABButtom";
import { FlexBox } from "@/src/components/FlexBox";
import { MetricCard } from "@/src/components/MetricCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import { StatusBadgeTone } from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import { formatMoney } from "@/src/domain/money";
import { useAccounts } from "@/src/features/accounts";
import {
  BillOccurrenceWithBill,
  useBillOccurrences,
  useBills,
  usePayBillOccurrence,
} from "@/src/features/bills";
import { useBudgets } from "@/src/features/budgets";
import { useGoalContributions, useGoals } from "@/src/features/goals";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { buildDashboard } from "@/src/features/home/buildDashboard";
import { buildInsights, Insight } from "@/src/features/home/buildInsights";
import { buildPeriodOptions, resolveActivePeriodKey } from "@/src/features/period";
import { useActiveSpace } from "@/src/features/spaces";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useTransactions } from "@/src/features/transactions";
import { serializeBill } from "@/src/models/Bill";
import { serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { serializeSavingsGoal } from "@/src/models/SavingsGoal";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { classifyLoadError, Navigation } from "@/src/utils";

const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

// U-09.3 no existe todavía: prioridad de S-09.3 (buildInsights.ts) reflejada
// aquí solo como presentación — el dominio no conoce tono ni CTA.
const INSIGHT_TONE: Record<Insight["id"], StatusBadgeTone> = {
  obligationsDueSoon: "warning",
  budgetPace: "warning",
  variableExpenseTrend: "neutral",
};

const INSIGHT_CTA: Record<Insight["id"], string> = {
  obligationsDueSoon: "Ver obligaciones",
  budgetPace: "Ver movimientos",
  variableExpenseTrend: "Ver movimientos",
};

interface RecentTransactionRowProps {
  transaction: FinanceTransaction;
  accountName?: string;
  categoryName?: string;
}

const RecentTransactionRow = ({
  transaction,
  accountName,
  categoryName,
}: RecentTransactionRowProps) => {
  const isIncome = transaction.type === "income";
  const isExpense = transaction.type === "expense";
  const title =
    transaction.payee?.trim() ||
    categoryName ||
    (isIncome ? "Ingreso" : isExpense ? "Gasto" : "Transferencia");
  const subtitle =
    transaction.type === "transfer"
      ? "Transferencia entre cuentas"
      : [accountName, categoryName].filter(Boolean).join(" · ");
  const amountPrefix = isIncome ? "+" : isExpense ? "-" : "";
  const amountColor = isIncome
    ? color.positive
    : isExpense
    ? color.negative
    : color.textPrimary;
  const amountLabel = `${amountPrefix}${formatMoney(transaction.amountMinor, transaction.currency)}`;

  return (
    <View
      style={styles.transactionRow}
      accessible
      accessibilityLabel={[title, subtitle, amountLabel].filter(Boolean).join(", ")}
    >
      <View style={styles.transactionDetails}>
        <Typography.BodyMedium>{title}</Typography.BodyMedium>
        {subtitle ? (
          <Typography.Caption styles={{ color: color.textMuted }}>{subtitle}</Typography.Caption>
        ) : null}
      </View>
      <Typography.BodyMedium styles={{ color: amountColor }}>{amountLabel}</Typography.BodyMedium>
    </View>
  );
};

const HomeV2 = () => {
  const navigation = Navigation();
  const { activeSpace } = useActiveSpace();
  const accountsQuery = useAccounts();
  const transactionsQuery = useTransactions();
  const budgetsQuery = useBudgets();
  const goalsQuery = useGoals();
  const goalContributionsQuery = useGoalContributions();
  const billsQuery = useBills();
  const occurrencesQuery = useBillOccurrences();
  const categoriesQuery = useSpaceCategories();
  const payMutation = usePayBillOccurrence();
  const storedPeriodKey = useStore((state) => state.periodKey);
  const setPeriodKey = useStore((state) => state.setPeriodKey);
  const [refreshing, setRefreshing] = useState(false);

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const transactions = useMemo(
    () => transactionsQuery.data ?? [],
    [transactionsQuery.data]
  );
  const budgets = useMemo(() => budgetsQuery.data ?? [], [budgetsQuery.data]);
  const goals = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data]);
  const goalContributions = useMemo(
    () => goalContributionsQuery.data ?? [],
    [goalContributionsQuery.data]
  );
  const bills = useMemo(() => billsQuery.data ?? [], [billsQuery.data]);
  const occurrences = useMemo(
    () => occurrencesQuery.data ?? [],
    [occurrencesQuery.data]
  );
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );

  const timezone = activeSpace?.space.timezone ?? FALLBACK_TIMEZONE;
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const now = new Date();
  const periodKey = resolveActivePeriodKey(storedPeriodKey, timezone, now);
  const dashboard = buildDashboard({
    periodKey,
    timezone,
    now,
    accounts,
    transactions,
    budgets,
    savingsGoals: goals,
    goalContributions,
    billOccurrences: occurrences,
    bills,
  });

  const accountNameById = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );
  const insights = buildInsights({
    dashboard,
    transactions,
    timezone,
    now,
    baseCurrency: currency,
    categoryNameById,
  });

  const loadError =
    accountsQuery.error ??
    transactionsQuery.error ??
    budgetsQuery.error ??
    goalsQuery.error ??
    goalContributionsQuery.error ??
    billsQuery.error ??
    occurrencesQuery.error ??
    categoriesQuery.error;
  const hasNoAccounts = accounts.length === 0;
  const isInitialLoading =
    (accountsQuery.isLoading ||
      transactionsQuery.isLoading ||
      budgetsQuery.isLoading ||
      goalsQuery.isLoading ||
      goalContributionsQuery.isLoading ||
      billsQuery.isLoading ||
      occurrencesQuery.isLoading ||
      categoriesQuery.isLoading) &&
    hasNoAccounts &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = !!loadError && !offline && hasNoAccounts;
  // Anexo §7.1 "Offline sin datos: estado completo; no prometer una cola de
  // sincronización no implementada" — antes de esta sesión, offline+sin
  // caché caía en el empty state de "Crea tu primera cuenta", que afirma
  // algo que no se sabe (podría tener cuentas que no cargaron todavía).
  const offlineWithoutData = offline && hasNoAccounts;
  const hasObligations =
    dashboard.obligations.overdue.length + dashboard.obligations.upcoming.length > 0;
  // U-09.2 "empty state progresivo": una cuenta recién creada sin ningún
  // movimiento (en ningún periodo, no solo el actual) no debe mostrar un
  // "Resumen del mes" con ceros fabricados. Si ya existen obligaciones o
  // presupuestos configurados, sí hay contenido real que mostrar aunque
  // todavía no haya transacciones.
  const showProgressiveEmpty =
    !hasNoAccounts &&
    !hasBlockingError &&
    !isInitialLoading &&
    !offlineWithoutData &&
    transactions.length === 0 &&
    !hasObligations &&
    dashboard.budgetsAtRisk.length === 0;
  const showDashboard =
    !hasNoAccounts &&
    !hasBlockingError &&
    !isInitialLoading &&
    !offlineWithoutData &&
    !showProgressiveEmpty;

  const refetchAll = useCallback(async () => {
    await Promise.all([
      accountsQuery.refetch(),
      transactionsQuery.refetch(),
      budgetsQuery.refetch(),
      goalsQuery.refetch(),
      goalContributionsQuery.refetch(),
      billsQuery.refetch(),
      occurrencesQuery.refetch(),
      categoriesQuery.refetch(),
    ]);
  }, [
    accountsQuery,
    transactionsQuery,
    budgetsQuery,
    goalsQuery,
    goalContributionsQuery,
    billsQuery,
    occurrencesQuery,
    categoriesQuery,
  ]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const handleBillPress = useCallback(
    (occurrence: BillOccurrenceWithBill) => {
      const bill = bills.find((candidate) => candidate.id === occurrence.billId);
      const rawOccurrence = occurrences.find(
        (candidate) => candidate.id === occurrence.id
      );
      if (!bill || !rawOccurrence) return;

      navigation.navigate("CreateBillV2", {
        bill: serializeBill(bill),
        occurrence: serializeBillOccurrence(rawOccurrence),
      });
    },
    [bills, navigation, occurrences]
  );

  const handleMarkPaid = useCallback(
    (occurrence: BillOccurrenceWithBill) => {
      payMutation.mutate(
        { occurrenceId: occurrence.id },
        {
          onError: () => {
            Alert.alert("Error", "No se pudo marcar como pagada. Inténtalo de nuevo.");
          },
        }
      );
    },
    [payMutation]
  );

  const handleInsightPress = useCallback(
    (insight: Insight) => {
      if (insight.navigation.type === "obligations") {
        navigation.navigate("Home", { screen: "Plan" });
        return;
      }

      navigation.navigate("TransactionsListV2", {
        categoryId: insight.navigation.categoryId,
        period: insight.navigation.period,
        type: insight.navigation.transactionType,
        status: insight.navigation.status,
        costNature: insight.navigation.costNature,
      });
    },
    [navigation]
  );

  const netDeltaLabel = `${dashboard.flow.netDeltaMinor >= 0 ? "+" : ""}${formatMoney(
    dashboard.flow.netDeltaMinor,
    currency
  )} frente al mes anterior`;

  const renderBillCard = (occurrence: BillOccurrenceWithBill) => (
    <BillCard
      key={occurrence.id}
      occurrence={occurrence}
      timezone={timezone}
      accountName={
        occurrence.defaultAccountId
          ? accountNameById[occurrence.defaultAccountId]
          : undefined
      }
      categoryName={categoryNameById[occurrence.categoryId]}
      onPress={() => handleBillPress(occurrence)}
      onMarkPaid={() => handleMarkPaid(occurrence)}
      isMutating={
        payMutation.isPending && payMutation.variables?.occurrenceId === occurrence.id
      }
    />
  );

  let body: React.ReactNode;
  if (hasBlockingError) {
    body = <ErrorState message={message} onRetry={refetchAll} />;
  } else if (isInitialLoading) {
    body = (
      <FlexBox style={styles.skeletonList}>
        <Skeleton width="45%" height={24} borderRadius={12} />
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} width="100%" height={96} borderRadius={12} />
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
          description="Conéctate para cargar tu panorama financiero."
        />
      </>
    );
  } else if (hasNoAccounts) {
    body = (
      <EmptyState
        icon="account-balance-wallet"
        title="Aún no tienes cuentas."
        description="Crea tu primera cuenta para ver tu panorama financiero."
        actionLabel="Crear primera cuenta"
        onAction={() => navigation.navigate("CreateAccount", undefined)}
      />
    );
  } else if (showProgressiveEmpty) {
    body = (
      <EmptyState
        icon="receipt-long"
        title="Ya tienes cuenta. ¡Registra tu primer movimiento!"
        description="Anota un ingreso, gasto o transferencia para ver tu resumen aquí."
        actionLabel="Registrar primer movimiento"
        onAction={() => navigation.navigate("CreateTransactionV2", undefined)}
      />
    );
  } else {
    body = (
      <>
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Typography.TitleSmall styles={styles.sectionHeaderTitle}>
              Saldo en cuentas
            </Typography.TitleSmall>
            <AppButton
              variant="text"
              title="Ver cuentas"
              onPress={() => navigation.navigate("Accounts", undefined)}
            />
          </View>
          <View
            accessible
            accessibilityLabel={`Saldo en cuentas, ${formatMoney(dashboard.spaceBalanceMinor, currency)}`}
          >
            <Typography.TitleLarge>
              {formatMoney(dashboard.spaceBalanceMinor, currency)}
            </Typography.TitleLarge>
          </View>
          <View style={styles.rows}>
            {dashboard.accountBalances.map((accountBalance) => (
              <View
                key={accountBalance.accountId}
                style={styles.dataRow}
                accessible
                accessibilityLabel={`${accountBalance.name}, ${formatMoney(
                  accountBalance.balanceMinor,
                  accountBalance.currency
                )}`}
              >
                <Typography.BodyMedium>{accountBalance.name}</Typography.BodyMedium>
                <Typography.BodyMedium>
                  {formatMoney(accountBalance.balanceMinor, accountBalance.currency)}
                </Typography.BodyMedium>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Typography.TitleSmall>Resumen del mes</Typography.TitleSmall>
          <View style={styles.metricsGrid}>
            <MetricCard
              style={styles.metricCard}
              label="Ingresos"
              value={formatMoney(dashboard.flow.current.incomeMinor, currency)}
              valueColor={color.positive}
            />
            <MetricCard
              style={styles.metricCard}
              label="Gastos"
              value={formatMoney(dashboard.flow.current.expenseMinor, currency)}
              valueColor={color.negative}
            />
            <MetricCard
              style={styles.metricCard}
              label="Neto"
              value={formatMoney(dashboard.flow.current.netMinor, currency)}
              delta={{
                label: netDeltaLabel,
                tone: dashboard.flow.netDeltaMinor >= 0 ? "positive" : "negative",
              }}
            />
            <MetricCard
              style={styles.metricCard}
              label="Tasa de ahorro"
              value={
                dashboard.flow.current.savingsRate !== null
                  ? `${dashboard.flow.current.savingsRate}%`
                  : "Sin ingresos"
              }
            />
          </View>
        </View>

        {hasObligations ? (
          <View style={styles.section}>
            <Typography.TitleSmall>Obligaciones</Typography.TitleSmall>
            {dashboard.obligations.overdue.length > 0 ? (
              <View style={styles.group}>
                <Typography.BodyMedium>{`Vencidas (${dashboard.obligations.overdue.length})`}</Typography.BodyMedium>
                <View style={styles.rows}>
                  {dashboard.obligations.overdue.map(renderBillCard)}
                </View>
              </View>
            ) : null}
            {dashboard.obligations.upcoming.length > 0 ? (
              <View style={styles.group}>
                <Typography.BodyMedium>{`Próximas (${dashboard.obligations.upcoming.length})`}</Typography.BodyMedium>
                <View style={styles.rows}>
                  {dashboard.obligations.upcoming.map(renderBillCard)}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {dashboard.budgetsAtRisk.length > 0 ? (
          <View style={styles.section}>
            <Typography.TitleSmall>Presupuestos en riesgo</Typography.TitleSmall>
            <View style={styles.rows}>
              {dashboard.budgetsAtRisk.map(({ budget, progress }) => (
                <BudgetCard
                  key={budget.id}
                  title={
                    budget.scope === "category"
                      ? categoryNameById[budget.categoryId ?? ""] ?? "Categoría"
                      : "Total"
                  }
                  progress={progress}
                  limitMinor={budget.limitMinor}
                  currency={budget.currency}
                  onPress={() =>
                    navigation.navigate("TransactionsListV2", {
                      categoryId:
                        budget.scope === "category" ? budget.categoryId : undefined,
                      period: "thisMonth",
                      type: "expense",
                      status: "posted",
                    })
                  }
                />
              ))}
            </View>
          </View>
        ) : null}

        {dashboard.priorityGoal ? (
          <View style={styles.section}>
            <Typography.TitleSmall>Meta de ahorro</Typography.TitleSmall>
            <GoalCard
              goal={dashboard.priorityGoal.goal}
              progress={dashboard.priorityGoal.progress}
              onPress={() =>
                navigation.navigate("GoalContributions", {
                  goalId: dashboard.priorityGoal!.goal.id,
                })
              }
              onEditPress={() =>
                navigation.navigate("CreateGoal", {
                  goal: serializeSavingsGoal(dashboard.priorityGoal!.goal),
                })
              }
            />
          </View>
        ) : null}

        <View style={styles.card}>
          <Typography.TitleSmall>Movimientos recientes</Typography.TitleSmall>
          {dashboard.recentTransactions.length === 0 ? (
            <Typography.BodyMedium styles={{ color: color.textMuted }}>
              Aún no hay movimientos este mes.
            </Typography.BodyMedium>
          ) : (
            <>
              <View style={styles.rows}>
                {dashboard.recentTransactions.map((transaction) => (
                  <RecentTransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    accountName={accountNameById[transaction.accountId ?? ""]}
                    categoryName={categoryNameById[transaction.categoryId ?? ""]}
                  />
                ))}
              </View>
              <AppButton
                variant="text"
                title="Ver más"
                onPress={() => navigation.navigate("Home", { screen: "Movimientos" })}
              />
            </>
          )}
        </View>

        {insights.length > 0 ? (
          <View style={styles.section}>
            <Typography.TitleSmall>Insights</Typography.TitleSmall>
            <View style={styles.rows}>
              {insights.map((insight) => (
                <AttentionCard
                  key={insight.id}
                  tone={INSIGHT_TONE[insight.id]}
                  title={insight.message}
                  ctaLabel={INSIGHT_CTA[insight.id]}
                  onPress={() => handleInsightPress(insight)}
                />
              ))}
            </View>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <>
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
        <AppTopBar title="Inicio" activeSpaceSlot={<SpaceSwitcher />} />
        {showDashboard ? (
          <SelectField
            label="Periodo"
            value={periodKey}
            options={buildPeriodOptions(timezone, now)}
            onChange={setPeriodKey}
            testID="home-period-select"
          />
        ) : null}
        {offline && !offlineWithoutData ? <OfflineBanner /> : null}
        {body}
      </ScreenScaffold>
      <SpeedFabView />
    </>
  );
};

export default HomeV2;

const styles = StyleSheet.create({
  skeletonList: {
    gap: spacing[16],
  },
  content: {
    gap: spacing[24],
    paddingBottom: spacing[48],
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
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[12],
  },
  // S-09.4: sin esto, "Ver cuentas" se corta contra el borde de la pantalla
  // con texto ampliado (font_scale ~1.3) — encontrado en vivo contra el
  // emulador (anexo §9.3: "escalado de texto sin cortar... cards"). El
  // título es el texto que puede darse el lujo de envolver a una segunda
  // línea; el botón de acción no.
  sectionHeaderTitle: {
    flexShrink: 1,
  },
  rows: {
    gap: spacing[12],
  },
  dataRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[16],
  },
  group: {
    gap: spacing[12],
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
  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[16],
  },
  transactionDetails: {
    flex: 1,
    gap: spacing[4],
  },
});
