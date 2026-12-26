import { CurrencyCode } from "../../domain/money";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { periodKeyInTimeZone } from "../../utils";
import { Dashboard, previousPeriodKey } from "./buildDashboard";

export interface InsightNavigation {
  period: "thisMonth";
  transactionType: "expense";
  status: "posted";
  costNature: "variable";
}

export interface Insight {
  id: "variableExpenseTrend";
  message: string;
  navigation: InsightNavigation;
}

export interface BuildInsightsParams {
  dashboard: Dashboard;
  transactions: FinanceTransaction[];
  timezone: string;
  baseCurrency: CurrencyCode;
}

const buildVariableExpenseTrendInsight = (
  dashboard: Dashboard,
  transactions: FinanceTransaction[],
  baseCurrency: CurrencyCode,
  timezone: string
): Insight | null => {
  const previousKey = previousPeriodKey(dashboard.periodKey);
  const totals = transactions.reduce(
    (result, transaction) => {
      if (
        transaction.status !== "posted" ||
        transaction.type !== "expense" ||
        transaction.costNature === "fixed" ||
        transaction.currency !== baseCurrency
      ) {
        return result;
      }

      const periodKey = periodKeyInTimeZone(transaction.occurredAt, timezone);
      if (periodKey === dashboard.periodKey) result.current += transaction.amountMinor;
      if (periodKey === previousKey) result.previous += transaction.amountMinor;
      return result;
    },
    { current: 0, previous: 0 }
  );

  if (totals.previous <= 0) return null;

  const percentChange = Math.round(
    ((totals.current - totals.previous) / totals.previous) * 100
  );
  if (percentChange === 0) return null;

  const direction = percentChange < 0 ? "bajó" : "subió";
  return {
    id: "variableExpenseTrend",
    message: `Tu gasto del día a día ${direction} ${Math.abs(
      percentChange
    )} % frente al mes anterior.`,
    navigation: {
      period: "thisMonth",
      transactionType: "expense",
      status: "posted",
      costNature: "variable",
    },
  };
};

// Los pagos próximos y los presupuestos en riesgo no van aquí: Inicio ya los muestra en su propia sección.
export const buildInsights = ({
  dashboard,
  transactions,
  timezone,
  baseCurrency,
}: BuildInsightsParams): Insight[] => {
  const trend = buildVariableExpenseTrendInsight(dashboard, transactions, baseCurrency, timezone);
  return trend ? [trend] : [];
};
