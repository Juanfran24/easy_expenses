import { Account } from "../../models/Account";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { Budget } from "../../models/Budget";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { GoalContribution } from "../../models/GoalContribution";
import { SavingsGoal } from "../../models/SavingsGoal";
import { buildDashboard, BuildDashboardParams } from "./buildDashboard";

const TIMEZONE = "America/Bogota";
const NOW = new Date("2026-08-10T17:00:00.000Z");

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-1",
  name: "Cash",
  type: "cash",
  currency: "COP",
  openingBalanceMinor: 100_000,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date("2026-08-01T00:00:00.000Z"),
  updatedAt: new Date("2026-08-01T00:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const makeTransaction = (
  overrides: Partial<FinanceTransaction> = {}
): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: new Date("2026-08-10T17:00:00.000Z"),
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-10T17:00:00.000Z"),
  updatedAt: new Date("2026-08-10T17:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const makeBudget = (overrides: Partial<Budget> = {}): Budget => ({
  id: "budget-1",
  periodKey: "2026-08",
  scope: "category",
  categoryId: "cat-1",
  limitMinor: 100_000,
  currency: "COP",
  repeatsMonthly: false,
  createdBy: "u1",
  createdAt: new Date("2026-08-01T00:00:00.000Z"),
  updatedAt: new Date("2026-08-01T00:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const makeGoal = (overrides: Partial<SavingsGoal> = {}): SavingsGoal => ({
  id: "goal-1",
  name: "Viaje",
  targetAmountMinor: 100_000,
  currency: "COP",
  icon: "flight",
  color: "#37CAA0",
  status: "active",
  createdBy: "u1",
  createdAt: new Date("2026-08-01T00:00:00.000Z"),
  updatedAt: new Date("2026-08-01T00:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const makeContribution = (
  overrides: Partial<GoalContribution> = {}
): GoalContribution => ({
  id: "contribution-1",
  goalId: "goal-1",
  amountMinor: 60_000,
  currency: "COP",
  source: "manual",
  occurredAt: NOW,
  createdBy: "u1",
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

const makeBill = (overrides: Partial<Bill> = {}): Bill => ({
  id: "bill-1",
  name: "Rent",
  defaultAmountMinor: 100_000,
  currency: "COP",
  categoryId: "cat-bill",
  recurrence: null,
  reminderOffsetsDays: [],
  timezone: TIMEZONE,
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-08-01T00:00:00.000Z"),
  updatedAt: new Date("2026-08-01T00:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const makeOccurrence = (
  overrides: Partial<BillOccurrence> = {}
): BillOccurrence => ({
  id: "occurrence-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-10T17:00:00.000Z"),
  amountMinor: 100_000,
  status: "scheduled",
  createdAt: new Date("2026-08-01T00:00:00.000Z"),
  updatedAt: new Date("2026-08-01T00:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const makeParams = (
  overrides: Partial<BuildDashboardParams> = {}
): BuildDashboardParams => ({
  periodKey: "2026-08",
  timezone: TIMEZONE,
  now: NOW,
  accounts: [],
  transactions: [],
  budgets: [],
  billOccurrences: [],
  bills: [],
  ...overrides,
});

describe("buildDashboard flow", () => {
  it("returns a null savings rate when current-period income is zero", () => {
    const result = buildDashboard(
      makeParams({ transactions: [makeTransaction({ amountMinor: 50_000 })] })
    );

    expect(result.flow.current).toEqual({
      incomeMinor: 0,
      expenseMinor: 50_000,
      netMinor: -50_000,
      savingsRate: null,
    });
  });

  it("calculates positive and negative savings rates", () => {
    const positive = buildDashboard(
      makeParams({
        transactions: [
          makeTransaction({ id: "income", type: "income", amountMinor: 100 }),
          makeTransaction({ id: "expense", amountMinor: 80 }),
        ],
      })
    );
    const negative = buildDashboard(
      makeParams({
        transactions: [
          makeTransaction({ id: "income", type: "income", amountMinor: 100 }),
          makeTransaction({ id: "expense", amountMinor: 150 }),
        ],
      })
    );

    expect(positive.flow.current.savingsRate).toBe(20);
    expect(negative.flow.current.savingsRate).toBe(-50);
  });

  it("counts only posted income and expenses in the requested period", () => {
    const transactions = [
      makeTransaction({ id: "income", type: "income", amountMinor: 100_000 }),
      makeTransaction({ id: "expense", amountMinor: 40_000 }),
      makeTransaction({ id: "other-month", occurredAt: new Date("2026-07-10T17:00:00.000Z"), amountMinor: 90_000 }),
      makeTransaction({ id: "pending", status: "pending", amountMinor: 80_000 }),
      makeTransaction({ id: "void", status: "void", amountMinor: 70_000 }),
      makeTransaction({
        id: "transfer",
        type: "transfer",
        amountMinor: 60_000,
        accountId: undefined,
        sourceAccountId: "acc-1",
        destinationAccountId: "acc-2",
      }),
    ];

    expect(buildDashboard(makeParams({ transactions })).flow.current).toEqual({
      incomeMinor: 100_000,
      expenseMinor: 40_000,
      netMinor: 60_000,
      savingsRate: 60,
    });
  });

  it("computes the previous flow and delta across the January year boundary", () => {
    const transactions = [
      makeTransaction({
        id: "january-income",
        type: "income",
        amountMinor: 200_000,
        occurredAt: new Date("2026-01-10T17:00:00.000Z"),
      }),
      makeTransaction({
        id: "january-expense",
        amountMinor: 50_000,
        occurredAt: new Date("2026-01-11T17:00:00.000Z"),
      }),
      makeTransaction({
        id: "december-income",
        type: "income",
        amountMinor: 100_000,
        occurredAt: new Date("2025-12-15T17:00:00.000Z"),
      }),
      makeTransaction({
        id: "december-expense",
        amountMinor: 25_000,
        occurredAt: new Date("2025-12-16T17:00:00.000Z"),
      }),
    ];

    const result = buildDashboard(
      makeParams({ periodKey: "2026-01", transactions })
    );

    expect(result.flow.current.netMinor).toBe(150_000);
    expect(result.flow.previous.netMinor).toBe(75_000);
    expect(result.flow.netDeltaMinor).toBe(75_000);
  });
});

describe("buildDashboard account balances", () => {
  it("keeps non-total accounts individually but excludes them and archived accounts from the space total", () => {
    const accounts = [
      makeAccount({ id: "second", name: "Second", openingBalanceMinor: 20_000, includeInTotal: false, sortOrder: 2 }),
      makeAccount({ id: "archived", name: "Archived", openingBalanceMinor: 999_000, archivedAt: NOW, sortOrder: 0 }),
      makeAccount({ id: "first", name: "First", openingBalanceMinor: 50_000, sortOrder: 1 }),
    ];
    const transactions = [
      makeTransaction({ id: "first-income", type: "income", accountId: "first", amountMinor: 10_000 }),
      makeTransaction({ id: "second-income", type: "income", accountId: "second", amountMinor: 5_000 }),
    ];

    const result = buildDashboard(makeParams({ accounts, transactions }));

    expect(result.accountBalances).toEqual([
      { accountId: "first", name: "First", currency: "COP", balanceMinor: 60_000 },
      { accountId: "second", name: "Second", currency: "COP", balanceMinor: 25_000 },
    ]);
    expect(result.spaceBalanceMinor).toBe(60_000);
  });
});

describe("buildDashboard obligations", () => {
  it("suma por separado lo vencido y lo próximo, sin lo pagado ni lo que está más lejos", () => {
    const { obligations } = buildDashboard(makeParams({
      bills: [makeBill()],
      billOccurrences: [
        makeOccurrence({ id: "vencida-1", dueAt: new Date("2020-01-10T17:00:00Z"), amountMinor: 80_000 }),
        makeOccurrence({ id: "vencida-2", dueAt: new Date("2020-02-10T17:00:00Z"), amountMinor: 1 }),
        makeOccurrence({ id: "hoy", dueAt: NOW, amountMinor: 900_000 }),
        makeOccurrence({ id: "pagada", dueAt: NOW, amountMinor: 7, status: "paid" }),
        makeOccurrence({ id: "lejana", dueAt: new Date("2099-01-10T17:00:00Z"), amountMinor: 9 }),
      ],
    }));

    expect(obligations.overdueTotalMinor).toBe(80_001);
    expect(obligations.upcomingTotalMinor).toBe(900_000);
  });

  it("selects and orders overdue and seven-day upcoming occurrences", () => {
    const billOccurrences = [
      makeOccurrence({ id: "day-8", dueAt: new Date("2026-08-18T17:00:00.000Z") }),
      makeOccurrence({ id: "day-7", dueAt: new Date("2026-08-17T17:00:00.000Z") }),
      makeOccurrence({ id: "old-overdue", dueAt: new Date("2026-06-01T17:00:00.000Z") }),
      makeOccurrence({ id: "today", dueAt: new Date("2026-08-10T17:00:00.000Z") }),
      makeOccurrence({ id: "paid", status: "paid", dueAt: new Date("2026-08-11T17:00:00.000Z") }),
      makeOccurrence({ id: "skipped", status: "skipped", dueAt: new Date("2026-08-12T17:00:00.000Z") }),
    ];

    const result = buildDashboard(
      makeParams({ billOccurrences, bills: [makeBill()] })
    );

    expect(result.obligations.overdue.map((item) => item.id)).toEqual([
      "old-overdue",
    ]);
    expect(result.obligations.upcoming.map((item) => item.id)).toEqual([
      "today",
      "day-7",
    ]);
  });
});

describe("buildDashboard budget attention", () => {
  it("excludes healthy and other-period budgets and orders exceeded before at-risk", () => {
    const budgets = [
      makeBudget({ id: "healthy", categoryId: "healthy", limitMinor: 100_000 }),
      makeBudget({ id: "at-risk", categoryId: "at-risk", limitMinor: 100_000 }),
      makeBudget({ id: "exceeded", categoryId: "exceeded", limitMinor: 100_000 }),
      makeBudget({ id: "other-period", periodKey: "2026-07", categoryId: "other", limitMinor: 1 }),
    ];
    const transactions = [
      makeTransaction({ id: "healthy-expense", categoryId: "healthy", amountMinor: 10_000 }),
      makeTransaction({ id: "at-risk-expense", categoryId: "at-risk", amountMinor: 40_000 }),
      makeTransaction({ id: "exceeded-expense", categoryId: "exceeded", amountMinor: 110_000 }),
      makeTransaction({ id: "other-expense", categoryId: "other", amountMinor: 10_000 }),
    ];

    const result = buildDashboard(makeParams({ budgets, transactions }));

    expect(result.budgetsAtRisk.map((entry) => entry.budget.id)).toEqual([
      "exceeded",
      "at-risk",
    ]);
    expect(result.budgetsAtRisk.map((entry) => entry.progress.status)).toEqual([
      "exceeded",
      "atRisk",
    ]);
  });
});

describe("buildDashboard recent transactions", () => {
  const transactions = [
    makeTransaction({ id: "day-1", occurredAt: new Date("2026-08-01T17:00:00.000Z") }),
    makeTransaction({ id: "day-5", occurredAt: new Date("2026-08-05T17:00:00.000Z") }),
    makeTransaction({ id: "day-10", occurredAt: new Date("2026-08-10T17:00:00.000Z") }),
    makeTransaction({ id: "day-15", occurredAt: new Date("2026-08-15T17:00:00.000Z") }),
    makeTransaction({ id: "pending", status: "pending", occurredAt: new Date("2026-08-20T17:00:00.000Z") }),
    makeTransaction({ id: "other-month", occurredAt: new Date("2026-07-31T17:00:00.000Z") }),
  ];

  it("defaults to the three newest posted transactions in the period", () => {
    const result = buildDashboard(makeParams({ transactions }));

    expect(result.recentTransactions.map((transaction) => transaction.id)).toEqual([
      "day-15",
      "day-10",
      "day-5",
    ]);
  });

  it("respects an explicit recent transaction limit", () => {
    const result = buildDashboard(
      makeParams({ transactions, recentTransactionsLimit: 2 })
    );

    expect(result.recentTransactions.map((transaction) => transaction.id)).toEqual([
      "day-15",
      "day-10",
    ]);
  });
});

describe("buildDashboard priority goal", () => {
  it("conecta metas y aportes con el selector de prioridad", () => {
    const result = buildDashboard(
      makeParams({ savingsGoals: [makeGoal()], goalContributions: [makeContribution()] })
    );

    expect(result.priorityGoal?.goal.id).toBe("goal-1");
    expect(result.priorityGoal?.progress).toMatchObject({
      contributedMinor: 60_000,
      remainingMinor: 40_000,
    });
  });

  it("mantiene compatibilidad aditiva y devuelve null sin metas", () => {
    expect(buildDashboard(makeParams()).priorityGoal).toBeNull();
  });
});
