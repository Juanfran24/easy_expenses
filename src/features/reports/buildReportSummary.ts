import { Budget } from "@/src/models/Budget";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { monthAxisLabel } from "@/src/utils/dateFormat";
import {
  BudgetProgress,
  calculateBudgetProgress,
} from "../budgets/budgetProgressSelector";
import {
  calculatePeriodFlow,
  DashboardPeriodFlow,
  previousPeriodKey,
} from "../home/buildDashboard";
import { periodKeyInTimeZone } from "../../utils";

export interface ReportTrendPoint {
  periodKey: string;
  label: string;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

export interface ReportCategoryBreakdownEntry {
  categoryId: string;
  categoryName: string;
  icon: string;
  amountMinor: number;
  /** Same category, previous month. */
  previousAmountMinor: number;
  percentOfExpense: number | null;
}

export interface ReportCostNatureBreakdown {
  fixedMinor: number;
  variableMinor: number;
  uncategorizedMinor: number;
}

export interface ReportBudgetComparisonEntry {
  budget: Budget;
  categoryName: string;
  progress: BudgetProgress;
}

export interface ReportFlowComparison {
  current: DashboardPeriodFlow;
  previous: DashboardPeriodFlow;
  netDeltaMinor: number;
  incomeDeltaMinor: number;
  expenseDeltaMinor: number;
}

export interface ReportSummary {
  periodKey: string;
  flow: ReportFlowComparison;
  trend: ReportTrendPoint[];
  categoryBreakdown: ReportCategoryBreakdownEntry[];
  costNature: ReportCostNatureBreakdown;
  budgetComparison: ReportBudgetComparisonEntry[];
}

export interface BuildReportSummaryParams {
  periodKey: string;
  timezone: string;
  now?: Date;
  transactions: FinanceTransaction[];
  budgets: Budget[];
  categories: SpaceCategory[];
  trendMonths?: number;
}

export const buildReportSummary = (
  params: BuildReportSummaryParams
): ReportSummary => {
  const {
    periodKey,
    timezone,
    now = new Date(),
    transactions,
    budgets,
    categories,
    trendMonths = 6,
  } = params;

  const current = calculatePeriodFlow(transactions, periodKey, timezone);
  const previous = calculatePeriodFlow(
    transactions,
    previousPeriodKey(periodKey),
    timezone
  );

  const normalizedTrendMonths = Math.max(0, Math.floor(trendMonths));
  const trendPeriodKeys = normalizedTrendMonths === 0 ? [] : [periodKey];
  while (trendPeriodKeys.length < normalizedTrendMonths) {
    trendPeriodKeys.push(previousPeriodKey(trendPeriodKeys.at(-1)!));
  }
  const trend = trendPeriodKeys.reverse().map((trendPeriodKey) => {
    const flow = calculatePeriodFlow(transactions, trendPeriodKey, timezone);
    return {
      periodKey: trendPeriodKey,
      label: monthAxisLabel(trendPeriodKey),
      incomeMinor: flow.incomeMinor,
      expenseMinor: flow.expenseMinor,
      netMinor: flow.netMinor,
    };
  });

  const currentExpenses = transactions.filter(
    (transaction) =>
      transaction.status === "posted" &&
      transaction.type === "expense" &&
      periodKeyInTimeZone(transaction.occurredAt, timezone) === periodKey
  );
  const previousKey = previousPeriodKey(periodKey);
  const previousByCategory = new Map<string, number>();
  const totalExpenseMinor = currentExpenses.reduce(
    (sum, transaction) => sum + transaction.amountMinor,
    0
  );
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  transactions.forEach((transaction) => {
    if (transaction.status !== "posted" || transaction.type !== "expense"
      || periodKeyInTimeZone(transaction.occurredAt, timezone) !== previousKey) return;
    const categoryId = transaction.categoryId && categoryById.has(transaction.categoryId) ? transaction.categoryId : "uncategorized";
    previousByCategory.set(categoryId, (previousByCategory.get(categoryId) ?? 0) + transaction.amountMinor);
  });
  const categoryTotals = new Map<
    string,
    Omit<ReportCategoryBreakdownEntry, "percentOfExpense">
  >();
  currentExpenses.forEach((transaction) => {
    const category = transaction.categoryId
      ? categoryById.get(transaction.categoryId)
      : undefined;
    const categoryId = category ? category.id : "uncategorized";
    const existing = categoryTotals.get(categoryId);
    categoryTotals.set(categoryId, {
      categoryId,
      categoryName: category?.name ?? "Sin categoría",
      icon: category?.icon ?? "category",
      previousAmountMinor: previousByCategory.get(categoryId) ?? 0,
      amountMinor: (existing?.amountMinor ?? 0) + transaction.amountMinor,
    });
  });
  const categoryBreakdown = Array.from(categoryTotals.values())
    .map((entry) => ({
      ...entry,
      percentOfExpense:
        totalExpenseMinor === 0
          ? null
          : Math.round((entry.amountMinor / totalExpenseMinor) * 100),
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);

  const costNature = currentExpenses.reduce<ReportCostNatureBreakdown>(
    (result, transaction) => {
      if (transaction.costNature === "fixed") {
        result.fixedMinor += transaction.amountMinor;
      } else if (transaction.costNature === "variable") {
        result.variableMinor += transaction.amountMinor;
      } else {
        result.uncategorizedMinor += transaction.amountMinor;
      }
      return result;
    },
    { fixedMinor: 0, variableMinor: 0, uncategorizedMinor: 0 }
  );

  const currentBudgets = budgets.filter((budget) => budget.periodKey === periodKey);
  const totalBudget = currentBudgets.find((budget) => budget.scope === "total");
  const categoryBudgets = currentBudgets.filter(
    (budget) => budget.scope === "category"
  );
  const orderedBudgets = totalBudget
    ? [totalBudget, ...categoryBudgets]
    : categoryBudgets;
  const budgetComparison = orderedBudgets.map((budget) => ({
    budget,
    categoryName:
      budget.scope === "total"
        ? "Total"
        : (budget.categoryId && categoryById.get(budget.categoryId)?.name) ||
          "Categoría",
    progress: calculateBudgetProgress(budget, transactions, { timezone, now }),
  }));

  return {
    periodKey,
    flow: {
      current,
      previous,
      netDeltaMinor: current.netMinor - previous.netMinor,
      incomeDeltaMinor: current.incomeMinor - previous.incomeMinor,
      expenseDeltaMinor: current.expenseMinor - previous.expenseMinor,
    },
    trend,
    categoryBreakdown,
    costNature,
    budgetComparison,
  };
};
