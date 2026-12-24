import { CurrencyCode, formatMoney } from "../../domain/money";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { dateKeyInTimeZone, periodKeyInTimeZone } from "../../utils";
import { Dashboard, previousPeriodKey } from "./buildDashboard";

export type InsightNavigation =
  | {
      type: "transactions";
      categoryId?: string;
      period: "thisMonth";
      transactionType: "expense";
      status: "posted";
      costNature?: "variable";
    }
  | { type: "obligations" };

export interface Insight {
  id: "budgetPace" | "obligationsDueSoon" | "variableExpenseTrend";
  message: string;
  navigation: InsightNavigation;
}

export interface BuildInsightsParams {
  dashboard: Dashboard;
  transactions: FinanceTransaction[];
  timezone: string;
  now?: Date;
  baseCurrency: CurrencyCode;
  categoryNameById: Record<string, string>;
  maxInsights?: number;
  /** How to write an amount; the real one by default. */
  money?: typeof formatMoney;
}

const buildObligationsDueSoonInsight = (
  dashboard: Dashboard,
  baseCurrency: CurrencyCode,
  timezone: string,
  now: Date,
  money: typeof formatMoney
): Insight | null => {
  const upcoming = dashboard.obligations.upcoming.filter(
    (occurrence) => occurrence.currency === baseCurrency
  );
  if (upcoming.length === 0) return null;

  const totalMinor = upcoming.reduce(
    (total, occurrence) => total + occurrence.amountMinor,
    0
  );
  const maxDueAt = upcoming.reduce((latest, occurrence) =>
    occurrence.dueAt.getTime() > latest.getTime() ? occurrence.dueAt : latest
  , upcoming[0].dueAt);
  const count = upcoming.length;
  const isDueToday =
    dateKeyInTimeZone(maxDueAt, timezone) === dateKeyInTimeZone(now, timezone);
  const closingPhrase = isDueToday
    ? count === 1
      ? "que vence hoy"
      : "que vencen hoy"
    : `antes del ${new Intl.DateTimeFormat("es-CO", {
        weekday: "long",
        timeZone: timezone,
      }).format(maxDueAt)}`;

  return {
    id: "obligationsDueSoon",
    message: `Tienes ${count} ${
      count === 1 ? "pago programado" : "pagos programados"
    } por ${money(totalMinor, baseCurrency)} ${closingPhrase}.`,
    navigation: { type: "obligations" },
  };
};

const buildBudgetPaceInsight = (
  dashboard: Dashboard,
  categoryNameById: Record<string, string>,
  timezone: string,
  now: Date
): Insight | null => {
  let selected:
    | { entry: Dashboard["budgetsAtRisk"][number]; overagePercent: number }
    | undefined;

  dashboard.budgetsAtRisk.forEach((entry) => {
    if (entry.budget.scope !== "category" || entry.progress.expectedPaceRatio <= 0) {
      return;
    }

    const overagePercent = Math.round(
      ((entry.progress.progressRatio - entry.progress.expectedPaceRatio) /
        entry.progress.expectedPaceRatio) *
        100
    );
    if (overagePercent <= 0) return;
    if (!selected || overagePercent > selected.overagePercent) {
      selected = { entry, overagePercent };
    }
  });

  if (!selected) return null;

  const { budget } = selected.entry;
  const day = Number(dateKeyInTimeZone(now, timezone).slice(8, 10));
  const categoryName = categoryNameById[budget.categoryId ?? ""] ?? "Categoría";

  return {
    id: "budgetPace",
    message: `${categoryName} está ${selected.overagePercent}% por encima del ritmo esperado para el día ${day}.`,
    navigation: {
      type: "transactions",
      categoryId: budget.categoryId,
      period: "thisMonth",
      transactionType: "expense",
      status: "posted",
    },
  };
};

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
    )}% frente al mes anterior.`,
    navigation: {
      type: "transactions",
      period: "thisMonth",
      transactionType: "expense",
      status: "posted",
      costNature: "variable",
    },
  };
};

export const buildInsights = (params: BuildInsightsParams): Insight[] => {
  const {
    dashboard,
    transactions,
    timezone,
    now = new Date(),
    baseCurrency,
    categoryNameById,
    maxInsights = 2,
    money = formatMoney,
  } = params;

  // Prioridad fija: fecha límite de obligación > riesgo de presupuesto > dato informativo.
  return [
    buildObligationsDueSoonInsight(dashboard, baseCurrency, timezone, now, money),
    buildBudgetPaceInsight(dashboard, categoryNameById, timezone, now),
    buildVariableExpenseTrendInsight(
      dashboard,
      transactions,
      baseCurrency,
      timezone
    ),
  ]
    .filter((insight): insight is Insight => insight !== null)
    .slice(0, Math.max(0, maxInsights));
};
