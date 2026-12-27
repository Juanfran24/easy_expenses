import { Account } from "../../models/Account";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { Budget } from "../../models/Budget";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { GoalContribution } from "../../models/GoalContribution";
import { SavingsGoal } from "../../models/SavingsGoal";
import { dateKeyInTimeZone, periodKeyInTimeZone } from "../../utils";
import { isAccountArchived } from "../accounts/accountHelpers";
import {
  accountsToShow,
  calculateAccountBalance,
  calculateSpaceBalance,
} from "../accounts/balanceSelector";
import {
  BudgetHealthStatus,
  BudgetProgress,
  calculateBudgetProgress,
} from "../budgets/budgetProgressSelector";
import {
  BillOccurrenceWithBill,
  joinBillOccurrencesWithBills,
} from "../bills/billGrouping";
import { PriorityGoal, selectPriorityGoal } from "../goals/priorityGoalSelector";

export interface DashboardAccountBalance {
  accountId: string;
  name: string;
  currency: Account["currency"];
  balanceMinor: number;
}

export interface DashboardPeriodFlow {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  savingsRate: number | null;
}

export interface DashboardFlow {
  current: DashboardPeriodFlow;
  previous: DashboardPeriodFlow;
  netDeltaMinor: number;
}

export interface DashboardObligations {
  overdue: BillOccurrenceWithBill[];
  overdueTotalMinor: number;
  upcoming: BillOccurrenceWithBill[];
  upcomingTotalMinor: number;
}

export interface DashboardBudgetAttention {
  budget: Budget;
  progress: BudgetProgress;
}

export interface Dashboard {
  periodKey: string;
  accountBalances: DashboardAccountBalance[];
  spaceBalanceMinor: number;
  flow: DashboardFlow;
  obligations: DashboardObligations;
  budgetsAtRisk: DashboardBudgetAttention[];
  priorityGoal: PriorityGoal | null;
  recentTransactions: FinanceTransaction[];
}

export interface BuildDashboardParams {
  periodKey: string;
  timezone: string;
  now?: Date;
  accounts: Account[];
  transactions: FinanceTransaction[];
  budgets: Budget[];
  billOccurrences: BillOccurrence[];
  bills: Bill[];
  savingsGoals?: SavingsGoal[];
  goalContributions?: GoalContribution[];
  recentTransactionsLimit?: number;
}

export const previousPeriodKey = (periodKey: string): string => {
  const [yearString, monthString] = periodKey.split("-");
  const year = Number(yearString);
  const month = Number(monthString);

  return month === 1
    ? `${year - 1}-12`
    : `${year}-${String(month - 1).padStart(2, "0")}`;
};

export const calculatePeriodFlow = (
  transactions: FinanceTransaction[],
  periodKey: string,
  timezone: string
): DashboardPeriodFlow => {
  const flow = transactions.reduce(
    (total, transaction) => {
      if (
        transaction.status !== "posted" ||
        (transaction.type !== "income" && transaction.type !== "expense") ||
        periodKeyInTimeZone(transaction.occurredAt, timezone) !== periodKey
      ) {
        return total;
      }

      if (transaction.type === "income") {
        total.incomeMinor += transaction.amountMinor;
      } else {
        total.expenseMinor += transaction.amountMinor;
      }
      return total;
    },
    { incomeMinor: 0, expenseMinor: 0 }
  );
  const netMinor = flow.incomeMinor - flow.expenseMinor;

  return {
    ...flow,
    netMinor,
    savingsRate:
      flow.incomeMinor === 0
        ? null
        : Math.round((netMinor / flow.incomeMinor) * 100),
  };
};

const dateKeyToUtcTimestamp = (dateKey: string): number => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

const totalMinor = (occurrences: BillOccurrenceWithBill[]): number =>
  occurrences.reduce((total, { amountMinor }) => total + amountMinor, 0);

export const buildDashboard = (params: BuildDashboardParams): Dashboard => {
  const {
    periodKey,
    timezone,
    now = new Date(),
    accounts,
    transactions,
    budgets,
    billOccurrences,
    bills,
    savingsGoals = [],
    goalContributions = [],
    recentTransactionsLimit = 3,
  } = params;

  const accountBalances = accountsToShow(accounts, transactions)
    .filter((account) => !isAccountArchived(account))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((account) => ({
      accountId: account.id,
      name: account.name,
      currency: account.currency,
      balanceMinor: calculateAccountBalance(account, transactions),
    }));

  const current = calculatePeriodFlow(transactions, periodKey, timezone);
  const previous = calculatePeriodFlow(
    transactions,
    previousPeriodKey(periodKey),
    timezone
  );

  const joinedOccurrences = joinBillOccurrencesWithBills(
    billOccurrences,
    bills,
    timezone,
    now
  );
  const todayTimestamp = dateKeyToUtcTimestamp(dateKeyInTimeZone(now, timezone));
  const dueAtAscending = (
    a: BillOccurrenceWithBill,
    b: BillOccurrenceWithBill
  ): number => a.dueAt.getTime() - b.dueAt.getTime();

  const overdue = joinedOccurrences
    .filter((occurrence) => occurrence.effectiveStatus === "overdue")
    .sort(dueAtAscending);
  const upcoming = joinedOccurrences
    .filter((occurrence) => {
      if (
        occurrence.effectiveStatus !== "due" &&
        occurrence.effectiveStatus !== "scheduled"
      ) {
        return false;
      }

      const dueTimestamp = dateKeyToUtcTimestamp(
        dateKeyInTimeZone(occurrence.dueAt, timezone)
      );
      const daysUntilDue = Math.round(
        (dueTimestamp - todayTimestamp) / (24 * 60 * 60 * 1000)
      );
      return daysUntilDue >= 0 && daysUntilDue <= 7;
    })
    .sort(dueAtAscending);

  const statusOrder: Record<Exclude<BudgetHealthStatus, "healthy">, number> = {
    exceeded: 0,
    atRisk: 1,
  };
  const budgetsAtRisk = budgets
    .filter((budget) => budget.periodKey === periodKey)
    .map((budget) => ({
      budget,
      progress: calculateBudgetProgress(budget, transactions, { timezone, now }),
    }))
    .filter(
      (entry): entry is DashboardBudgetAttention & {
        progress: BudgetProgress & {
          status: Exclude<BudgetHealthStatus, "healthy">;
        };
      } => entry.progress.status !== "healthy"
    )
    .sort(
      (a, b) =>
        statusOrder[a.progress.status] - statusOrder[b.progress.status] ||
        b.progress.progressRatio - a.progress.progressRatio
    );

  const recentTransactions = transactions
    .filter(
      (transaction) =>
        transaction.status === "posted" &&
        periodKeyInTimeZone(transaction.occurredAt, timezone) === periodKey
    )
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
    .slice(0, recentTransactionsLimit);

  return {
    periodKey,
    accountBalances,
    spaceBalanceMinor: calculateSpaceBalance(accounts, transactions),
    flow: {
      current,
      previous,
      netDeltaMinor: current.netMinor - previous.netMinor,
    },
    obligations: {
      overdue,
      overdueTotalMinor: totalMinor(overdue),
      upcoming,
      upcomingTotalMinor: totalMinor(upcoming),
    },
    budgetsAtRisk,
    priorityGoal: selectPriorityGoal(savingsGoals, goalContributions),
    recentTransactions,
  };
};
