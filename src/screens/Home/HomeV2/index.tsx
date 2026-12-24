import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { MaterialIcons } from "@expo/vector-icons";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { AppButton } from "@/src/components/AppButton";
import { AttentionCard } from "@/src/components/AttentionCard";
import BillCard from "@/src/components/BillCard";
import BudgetCard from "@/src/components/BudgetCard";
import { GoalSnapshot } from "./GoalSnapshot";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import { FlowOverview } from "./FlowOverview";
import OfflineBanner from "@/src/components/OfflineBanner";
import { SelectField } from "@/src/components/SelectField";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { ArchivedBillReferenceError } from "@/src/data/firebase/repositories/billPaymentsRepository";
import { describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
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
import { shouldWelcome } from "@/src/features/home/shouldWelcome";
import { useCivilDay } from "@/src/features/home/useCivilDay";
import { buildPeriodOptions, resolveActivePeriodKey } from "@/src/features/period";
import { useActiveSpace } from "@/src/features/spaces";
import { useTransactions } from "@/src/features/transactions";
import { serializeBill } from "@/src/models/Bill";
import { serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { FinanceTransaction, serializeFinanceTransaction } from "@/src/models/FinanceTransaction";
import { BalanceScene, homeArt } from "./BalanceScene";
import { Welcome } from "./Welcome";
import { serializeSavingsGoal } from "@/src/models/SavingsGoal";
import { useTheme } from "@/src/shared/theme/ThemeProvider";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { formatMonth, formatShortDay } from "@/src/utils/dateFormat";
import { summarizeLoad, Navigation } from "@/src/utils";

const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface RecentTransactionRowProps {
  transaction: FinanceTransaction;
  accountName?: string;
  categoryName?: string;
  dateLabel: string;
}

const RecentTransactionRow = ({
  transaction,
  accountName,
  categoryName,
  dateLabel,
}: RecentTransactionRowProps) => {
  const theme = useTheme();
  const navigation = Navigation();
  const money = useMoneyFormat();
  const isIncome = transaction.type === "income";
  const isExpense = transaction.type === "expense";
  const title =
    transaction.payee?.trim() ||
    categoryName ||
    (isIncome ? "Ingreso" : isExpense ? "Gasto" : "Transferencia");
  const subtitle =
    transaction.type === "transfer"
      ? accountName || "Transferencia entre cuentas"
      : [accountName, categoryName === title ? undefined : categoryName].filter(Boolean).join(" · ");
  const amountPrefix = isIncome ? "+" : isExpense ? "-" : "";
  const amountColor = isIncome && theme.mode === "dark"
    ? theme.colors.brandText
    : theme.colors.textPrimary;
  const amountLabel = `${amountPrefix}${money(transaction.amountMinor, transaction.currency)}`;

  return (
    <Pressable
      onPress={() => navigation.navigate("TransactionDetailV2", { transaction: serializeFinanceTransaction(transaction) })}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.transactionRow,
        {
          backgroundColor: "transparent",
          borderColor: theme.colors.borderSubtle,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
      accessible
      accessibilityLabel={describeMaskedMoney([title, subtitle, dateLabel, amountLabel].filter(Boolean).join(", "))}
    >
      <View style={[styles.transactionIcon, { backgroundColor: theme.colors.surfaceSubtle }]} importantForAccessibility="no-hide-descendants">
        <MaterialIcons name={isIncome ? "south-west" : isExpense ? "north-east" : "swap-horiz"} size={20} color={isIncome ? theme.colors.brandText : theme.colors.textSecondary} />
      </View>
      <View style={styles.transactionDetails}>
        <View style={styles.transactionTitle}>
          <Typography.BodyMedium styles={{ color: theme.colors.textPrimary, flexGrow: 1, flexBasis: 100 }}>
            {title}
          </Typography.BodyMedium>
          <Typography.BodyMedium styles={{ color: amountColor, flexShrink: 1, fontFamily: "Figtree_SemiBold", fontVariant: ["tabular-nums"] }}>
            {amountLabel}
          </Typography.BodyMedium>
        </View>
        <View style={styles.transactionTitle}>
          {subtitle ? <Typography.Caption styles={{ color: theme.colors.textMuted, flexShrink: 1 }}>{subtitle}</Typography.Caption> : null}
          <Typography.Caption styles={{ color: theme.colors.textMuted }}>{dateLabel}</Typography.Caption>
        </View>
      </View>
    </Pressable>
  );
};

const HomeV2 = () => {
  const theme = useTheme();
  const navigation = Navigation();
  const money = useMoneyFormat();
  const { activeSpace } = useActiveSpace();
  const canEditPersonal = activeSpace?.space.type === "personal" && activeSpace.role !== "viewer";
  const accountsQuery = useAccounts();
  const transactionsQuery = useTransactions();
  const budgetsQuery = useBudgets();
  const goalsQuery = useGoals();
  const goalContributionsQuery = useGoalContributions();
  const billsQuery = useBills();
  const occurrencesQuery = useBillOccurrences();
  const categoriesQuery = useSpaceCategories();
  const payMutation = usePayBillOccurrence();
  const notifySuccess = useSuccessNotice();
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
  // El resumen depende del día civil del espacio, no de la hora: con la misma
  // fecha y los mismos datos no hace falta recalcularlo en cada render.
  const civilDay = useCivilDay(timezone);
  const clock = useMemo(() => ({ civilDay, timezone, now: new Date() }), [civilDay, timezone]);
  const { now } = clock;
  const periodKey = resolveActivePeriodKey(storedPeriodKey, timezone, now);
  const periodOptions = useMemo(() => buildPeriodOptions(clock.timezone, clock.now), [clock]);
  const dashboard = useMemo(
    () =>
      buildDashboard({
        periodKey,
        timezone: clock.timezone,
        now: clock.now,
        accounts,
        transactions,
        budgets,
        savingsGoals: goals,
        goalContributions,
        billOccurrences: occurrences,
        bills,
      }),
    [periodKey, clock, accounts, transactions, budgets, goals, goalContributions, occurrences, bills]
  );

  const accountNameById = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );
  const categoryIconById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.icon])),
    [categories]
  );
  const insights = useMemo(
    () =>
      buildInsights({
        dashboard,
        transactions,
        timezone: clock.timezone,
        baseCurrency: currency,
      }),
    [dashboard, transactions, clock, currency]
  );

  const hasNoAccounts = accounts.length === 0;
  const { blockingMessage, isInitialLoading, offline } = summarizeLoad([
    accountsQuery,
    transactionsQuery,
    budgetsQuery,
    goalsQuery,
    goalContributionsQuery,
    billsQuery,
    occurrencesQuery,
    categoriesQuery,
  ]);
  const hasObligations =
    dashboard.obligations.overdue.length + dashboard.obligations.upcoming.length > 0;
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
      if (!canEditPersonal) return;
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
    [bills, canEditPersonal, navigation, occurrences]
  );

  const handleMarkPaid = useCallback(
    (occurrence: BillOccurrenceWithBill) => {
      if (!canEditPersonal) return;
      // Con mutate, pagar otro antes de la respuesta perdería el aviso de este.
      payMutation.mutateAsync({ occurrenceId: occurrence.id }).then(
        () => notifySuccess("Pago registrado"),
        (error: unknown) => {
          if (error instanceof UnconfirmedWriteError) return AppDialog.alert("Cambio sin confirmar", error.message);
          AppDialog.alert("No se marcó como pagado", error instanceof ArchivedBillReferenceError ? error.message : "Revisa tu conexión e inténtalo de nuevo.");
        },
      );
    },
    [canEditPersonal, notifySuccess, payMutation]
  );

  const handleInsightPress = useCallback(
    (insight: Insight) => {
      navigation.navigate("TransactionsListV2", {
        period: insight.navigation.period,
        type: insight.navigation.transactionType,
        status: insight.navigation.status,
        costNature: insight.navigation.costNature,
      });
    },
    [navigation]
  );

  const netDeltaLabel = `Balance: ${money(Math.abs(dashboard.flow.netDeltaMinor), currency)} ${
    dashboard.flow.netDeltaMinor > 0 ? "más" : "menos"
  } que el mes anterior`;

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
      onPress={canEditPersonal ? () => handleBillPress(occurrence) : undefined}
      onMarkPaid={canEditPersonal ? () => handleMarkPaid(occurrence) : undefined}
      isMutating={
        payMutation.isPending && payMutation.variables?.occurrenceId === occurrence.id
      }
    />
  );

  let body: React.ReactNode;
  if (blockingMessage) {
    body = <ErrorState message={blockingMessage} onRetry={refetchAll} />;
  } else if (isInitialLoading) {
    body = (
      <FlexBox style={styles.skeletonList}>
        <Skeleton width="45%" height={24} borderRadius={12} />
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} width="100%" height={96} borderRadius={12} />
        ))}
      </FlexBox>
    );
  } else if (canEditPersonal && shouldWelcome({ accounts, transactions, dashboard })) {
    body = (
      <Welcome
        onAccount={(preset) => navigation.navigate("CreateAccount", preset && { preset })}
        onExpense={() => navigation.navigate("CreateTransactionV2", { type: "expense" })}
      />
    );
  } else if (hasNoAccounts) {
    body = (
      <EmptyState
        icon="account-balance-wallet"
        title="Aún no tienes cuentas."
        description="Una cuenta es donde tienes dinero: efectivo, un banco o una billetera digital."
        actionLabel="Crear primera cuenta"
        onAction={() => navigation.navigate("CreateAccount", undefined)}
      />
    );
  } else {
    body = (
      <>
        <Animated.View entering={FadeInDown.duration(450).reduceMotion(ReduceMotion.System)}>
          <BalanceScene
            balance={dashboard.spaceBalanceMinor}
            currency={currency}
            accountCount={dashboard.accountBalances.length}
            readOnly={activeSpace?.role === "viewer"}
            onAccounts={() => navigation.navigate("Accounts", undefined)}
            onExpense={() => navigation.navigate("CreateTransactionV2", { type: "expense" })}
            onIncome={() => navigation.navigate("CreateTransactionV2", { type: "income" })}
            onTransfer={() => navigation.navigate("CreateTransactionV2", { type: "transfer" })}
          />
        </Animated.View>

        <View style={[styles.lowerSurface, { backgroundColor: theme.colors.surfaceBase }]}>
        <FlowOverview
          income={dashboard.flow.current.incomeMinor}
          expense={dashboard.flow.current.expenseMinor}
          previousIncome={dashboard.flow.previous.incomeMinor}
          previousExpense={dashboard.flow.previous.expenseMinor}
          net={dashboard.flow.current.netMinor}
          savingsRate={dashboard.flow.current.savingsRate}
          deltaLabel={dashboard.flow.netDeltaMinor !== 0 ? netDeltaLabel : ""}
          currency={currency}
          onRegister={activeSpace?.role === "viewer" ? undefined : () => navigation.navigate("CreateTransactionV2", undefined)}
          periodSelector={<SelectField compact label="Mes del resumen" displayValue={formatMonth(periodKey)} value={periodKey} options={periodOptions} onChange={setPeriodKey} testID="home-period-select" />}
        />

        {hasObligations ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Typography.TitleMedium accessibilityRole="header" styles={[styles.sectionHeaderTitle, { color: theme.colors.textPrimary }]}>
                Pagos programados
              </Typography.TitleMedium>
              <AppButton
                variant="text"
                title="Ver todos"
                accessibilityLabel="Ver todos los pagos programados"
                onPress={() => navigation.navigate("Home", { screen: "Plan", params: { section: "bills" } })}
              />
            </View>
            {dashboard.obligations.overdue.length > 0 ? (
              <View style={styles.group}>
                <Typography.BodyMedium styles={{ color: theme.colors.danger }}>
                  {`Vencidos (${dashboard.obligations.overdue.length}) · ${money(dashboard.obligations.overdueTotalMinor, currency)}`}
                </Typography.BodyMedium>
                <View style={styles.rows}>
                  {dashboard.obligations.overdue.map(renderBillCard)}
                </View>
              </View>
            ) : null}
            {dashboard.obligations.upcoming.length > 0 ? (
              <View style={styles.group}>
                <Typography.BodyMedium styles={{ color: theme.colors.warning }}>
                  {`Próximos (${dashboard.obligations.upcoming.length}) · ${money(dashboard.obligations.upcomingTotalMinor, currency)}`}
                </Typography.BodyMedium>
                <View style={styles.rows}>
                  {dashboard.obligations.upcoming.map(renderBillCard)}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {dashboard.budgetsAtRisk.length > 0 ? (
          <View style={styles.section}>
            <Typography.TitleMedium accessibilityRole="header" styles={{ color: theme.colors.textPrimary }}>
              Presupuestos en riesgo
            </Typography.TitleMedium>
            <View style={styles.rows}>
              {dashboard.budgetsAtRisk.map(({ budget, progress }) => (
                <BudgetCard
                  key={budget.id}
                  title={
                    budget.scope === "category"
                      ? categoryNameById[budget.categoryId ?? ""] ?? "Categoría"
                      : "Todos los gastos"
                  }
                  icon={
                    budget.scope === "category"
                      ? categoryIconById[budget.categoryId ?? ""] ?? "category"
                      : "account-balance-wallet"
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

        {/* MOVIMIENTOS RECIENTES */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: "transparent",
              borderColor: theme.colors.borderSubtle,
            },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Typography.TitleMedium accessibilityRole="header" styles={[styles.sectionHeaderTitle, { color: theme.colors.textPrimary }]}>
              Últimos movimientos
            </Typography.TitleMedium>
            <AppButton
              variant="text"
              title="Ver historial"
              onPress={() => navigation.navigate("Home", { screen: "Movimientos" })}
            />
          </View>
          {dashboard.recentTransactions.length === 0 ? (
            <Typography.BodyMedium styles={{ color: theme.colors.textMuted }}>
              No hay movimientos en este mes.
            </Typography.BodyMedium>
          ) : (
            <View>
              {dashboard.recentTransactions.map((transaction) => (
                <RecentTransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  accountName={transaction.type === "transfer" ? `${accountNameById[transaction.sourceAccountId ?? ""] ?? "Cuenta"} → ${accountNameById[transaction.destinationAccountId ?? ""] ?? "Cuenta"}` : accountNameById[transaction.accountId ?? ""]}
                  categoryName={categoryNameById[transaction.categoryId ?? ""]}
                  dateLabel={formatShortDay(transaction.occurredAt, timezone)}
                />
              ))}
            </View>
          )}
        </View>

        {dashboard.priorityGoal ? (
          <View style={styles.section}>
            <Typography.TitleMedium accessibilityRole="header" styles={{ color: theme.colors.textPrimary }}>Tu meta</Typography.TitleMedium>
            <GoalSnapshot
              goal={dashboard.priorityGoal.goal}
              progress={dashboard.priorityGoal.progress}
              onPress={() => navigation.navigate("GoalContributions", { goalId: dashboard.priorityGoal!.goal.id })}
              onEdit={activeSpace?.role === "viewer" ? undefined : () => navigation.navigate("CreateGoal", { goal: serializeSavingsGoal(dashboard.priorityGoal!.goal) })}
            />
          </View>
        ) : null}

        {insights.length > 0 ? (
          <View style={styles.section}>
            <Typography.TitleMedium accessibilityRole="header" styles={{ color: theme.colors.textPrimary }}>
              Para tener en cuenta
            </Typography.TitleMedium>
            <View style={styles.rows}>
              {insights.map((insight) => (
                <AttentionCard
                  key={insight.id}
                  tone="neutral"
                  title={insight.message}
                  ctaLabel="Ver movimientos"
                  onPress={() => handleInsightPress(insight)}
                />
              ))}
            </View>
          </View>
        ) : null}
        </View>
      </>
    );
  }

  return (
    <>
      <SpaceScreen
        scroll
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: theme.colors.surfaceBase }}
        contentContainerStyle={styles.content}
        background={<LinearGradient colors={homeArt.background} locations={[0, 0.36, 1]} style={StyleSheet.absoluteFill} />}
        refreshControl={
          isInitialLoading ? undefined : (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[theme.colors.brandPrimary]}
              progressBackgroundColor={theme.colors.surfaceCard}
            />
          )
        }
      >
        {offline && !blockingMessage ? <OfflineBanner /> : null}
        {body}
      </SpaceScreen>
    </>
  );
};

export default HomeV2;

const styles = StyleSheet.create({
  skeletonList: {
    gap: spacing[16],
  },
  content: {
    gap: 0,
    flexGrow: 1,
    paddingBottom: 0,
  },
  lowerSurface: { marginHorizontal: -16, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 100, gap: 28, flexGrow: 1 },
  card: {
    gap: spacing[16],
    paddingTop: spacing[16],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  section: {
    gap: spacing[16],
  },
  sectionHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[12],
  },
  sectionHeaderTitle: {
    flexShrink: 1,
  },
  rows: {
    gap: spacing[12],
  },
  group: {
    gap: spacing[12],
  },
  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing[12],
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing[12],
  },
  transactionIcon: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  transactionDetails: {
    flex: 1,
    gap: spacing[4],
  },
  transactionTitle: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 4 },
});
