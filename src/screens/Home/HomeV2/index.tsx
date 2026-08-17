import React, { useCallback, useMemo } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import BillCard from "@/src/components/BillCard";
import BudgetCard from "@/src/components/BudgetCard";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import OfflineBanner from "@/src/components/OfflineBanner";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Skeleton from "@/src/components/Skeleton";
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
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { buildDashboard } from "@/src/features/home/buildDashboard";
import { buildInsights, Insight } from "@/src/features/home/buildInsights";
import { useActiveSpace } from "@/src/features/spaces";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useTransactions } from "@/src/features/transactions";
import { serializeBill } from "@/src/models/Bill";
import { serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { classifyLoadError, Navigation, periodKeyInTimeZone } from "@/src/utils";

const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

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

  return (
    <View style={styles.transactionRow}>
      <View style={styles.transactionDetails}>
        <Typography.BodyMedium>{title}</Typography.BodyMedium>
        {subtitle ? (
          <Typography.Caption styles={{ color: color.textMuted }}>{subtitle}</Typography.Caption>
        ) : null}
      </View>
      <Typography.BodyMedium styles={{ color: amountColor }}>
        {`${amountPrefix}${formatMoney(transaction.amountMinor, transaction.currency)}`}
      </Typography.BodyMedium>
    </View>
  );
};

const HomeV2 = () => {
  const navigation = Navigation();
  const { activeSpace } = useActiveSpace();
  const accountsQuery = useAccounts();
  const transactionsQuery = useTransactions();
  const budgetsQuery = useBudgets();
  const billsQuery = useBills();
  const occurrencesQuery = useBillOccurrences();
  const categoriesQuery = useSpaceCategories();
  const payMutation = usePayBillOccurrence();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const transactions = useMemo(
    () => transactionsQuery.data ?? [],
    [transactionsQuery.data]
  );
  const budgets = useMemo(() => budgetsQuery.data ?? [], [budgetsQuery.data]);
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
  const periodKey = periodKeyInTimeZone(now, timezone);
  const dashboard = buildDashboard({
    periodKey,
    timezone,
    now,
    accounts,
    transactions,
    budgets,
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
    billsQuery.error ??
    occurrencesQuery.error ??
    categoriesQuery.error;
  const hasNoAccounts = accounts.length === 0;
  const isInitialLoading =
    (accountsQuery.isLoading ||
      transactionsQuery.isLoading ||
      budgetsQuery.isLoading ||
      billsQuery.isLoading ||
      occurrencesQuery.isLoading ||
      categoriesQuery.isLoading) &&
    hasNoAccounts &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = !!loadError && !offline && hasNoAccounts;

  const refetchAll = useCallback(async () => {
    await Promise.all([
      accountsQuery.refetch(),
      transactionsQuery.refetch(),
      budgetsQuery.refetch(),
      billsQuery.refetch(),
      occurrencesQuery.refetch(),
      categoriesQuery.refetch(),
    ]);
  }, [
    accountsQuery,
    transactionsQuery,
    budgetsQuery,
    billsQuery,
    occurrencesQuery,
    categoriesQuery,
  ]);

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

  if (hasBlockingError) {
    return (
      <View style={styles.stateContainer}>
        <ErrorState message={message} onRetry={refetchAll} />
      </View>
    );
  }

  if (isInitialLoading) {
    return (
      <View style={styles.stateContainer}>
        <FlexBox style={styles.skeletonList}>
          <Skeleton width="45%" height={24} borderRadius={12} />
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} width="100%" height={96} borderRadius={12} />
          ))}
        </FlexBox>
      </View>
    );
  }

  if (hasNoAccounts) {
    return (
      <View style={styles.stateContainer}>
        <EmptyState
          icon="account-balance-wallet"
          title="Aún no tienes cuentas."
          description="Crea tu primera cuenta para ver tu panorama financiero."
          actionLabel="Crear primera cuenta"
          onAction={() => navigation.navigate("CreateAccount", undefined)}
        />
      </View>
    );
  }

  const formattedPeriod = new Intl.DateTimeFormat("es-CO", {
    month: "long",
    year: "numeric",
    timeZone: timezone,
  }).format(now);
  const periodLabel = `${formattedPeriod.charAt(0).toUpperCase()}${formattedPeriod.slice(1)}`;
  const hasObligations =
    dashboard.obligations.overdue.length + dashboard.obligations.upcoming.length > 0;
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

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AppTopBar title="Inicio" activeSpaceSlot={<SpaceSwitcher />} />
      <Typography.Caption styles={styles.periodLabel}>{periodLabel}</Typography.Caption>

      {offline ? <OfflineBanner /> : null}

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Typography.TitleSmall>Saldo en cuentas</Typography.TitleSmall>
          <AppButton
            variant="text"
            title="Ver cuentas"
            onPress={() => navigation.navigate("Accounts", undefined)}
          />
        </View>
        <Typography.TitleLarge>
          {formatMoney(dashboard.spaceBalanceMinor, currency)}
        </Typography.TitleLarge>
        <View style={styles.rows}>
          {dashboard.accountBalances.map((accountBalance) => (
            <View key={accountBalance.accountId} style={styles.dataRow}>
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
        <View style={styles.rows}>
          <View style={styles.dataRow}>
            <Typography.BodyMedium>Ingresos</Typography.BodyMedium>
            <Typography.BodyMedium styles={{ color: color.positive }}>
              {formatMoney(dashboard.flow.current.incomeMinor, currency)}
            </Typography.BodyMedium>
          </View>
          <View style={styles.dataRow}>
            <Typography.BodyMedium>Gastos</Typography.BodyMedium>
            <Typography.BodyMedium styles={{ color: color.negative }}>
              {formatMoney(dashboard.flow.current.expenseMinor, currency)}
            </Typography.BodyMedium>
          </View>
          <View style={styles.dataRow}>
            <Typography.BodyMedium>Neto</Typography.BodyMedium>
            <Typography.BodyMedium>
              {formatMoney(dashboard.flow.current.netMinor, currency)}
            </Typography.BodyMedium>
          </View>
          <View style={styles.dataRow}>
            <Typography.BodyMedium>Tasa de ahorro</Typography.BodyMedium>
            <Typography.BodyMedium>
              {dashboard.flow.current.savingsRate !== null
                ? `${dashboard.flow.current.savingsRate}%`
                : "Sin ingresos"}
            </Typography.BodyMedium>
          </View>
        </View>
        <Typography.Caption styles={{ color: color.textMuted }}>
          {netDeltaLabel}
        </Typography.Caption>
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
              <Pressable
                key={insight.id}
                onPress={() => handleInsightPress(insight)}
                accessibilityRole="button"
                accessibilityLabel={insight.message}
                style={styles.card}
              >
                <Typography.BodyMedium>{insight.message}</Typography.BodyMedium>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </ScreenScaffold>
  );
};

export default HomeV2;

const styles = StyleSheet.create({
  stateContainer: {
    flex: 1,
    backgroundColor: color.canvas,
  },
  skeletonList: {
    gap: spacing[16],
    padding: spacing[24],
  },
  content: {
    gap: spacing[24],
    paddingBottom: spacing[48],
  },
  periodLabel: {
    color: color.textMuted,
    marginTop: -spacing[16],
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
