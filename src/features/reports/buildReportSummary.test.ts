import { Budget } from "@/src/models/Budget";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import {
  buildReportSummary,
  BuildReportSummaryParams,
} from "./buildReportSummary";

const TIMEZONE = "America/Bogota";
const NOW = new Date("2026-08-15T15:00:00.000Z");

const category: SpaceCategory = {
  id: "cat-1",
  name: "Mercado",
  type: "expense",
  icon: "cart",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const makeTransaction = (
  overrides: Partial<FinanceTransaction> = {}
): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: new Date("2026-08-10T15:00:00.000Z"),
  accountId: "acc-1",
  categoryId: "cat-1",
  costNature: "variable",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-10"),
  updatedAt: new Date("2026-08-10"),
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
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

const makeParams = (
  overrides: Partial<BuildReportSummaryParams> = {}
): BuildReportSummaryParams => ({
  periodKey: "2026-08",
  timezone: TIMEZONE,
  now: NOW,
  transactions: [],
  budgets: [],
  categories: [category],
  ...overrides,
});

describe("buildReportSummary", () => {
  it("devuelve ceros y colecciones vacías cuando no hay datos", () => {
    const result = buildReportSummary(makeParams({ categories: [], trendMonths: 4 }));

    expect(result.flow.current).toEqual({
      incomeMinor: 0,
      expenseMinor: 0,
      netMinor: 0,
      savingsRate: null,
    });
    expect(result.trend).toHaveLength(4);
    expect(result.trend.every((point) => point.incomeMinor === 0 && point.expenseMinor === 0 && point.netMinor === 0)).toBe(true);
    expect(result.categoryBreakdown).toEqual([]);
    expect(result.costNature).toEqual({ fixedMinor: 0, variableMinor: 0, uncategorizedMinor: 0 });
    expect(result.budgetComparison).toEqual([]);
  });

  it("asigna 100 por ciento cuando una sola categoría concentra el gasto", () => {
    const result = buildReportSummary(
      makeParams({ transactions: [makeTransaction()] })
    );

    expect(result.categoryBreakdown).toEqual([
      expect.objectContaining({ categoryId: "cat-1", percentOfExpense: 100 }),
    ]);
  });

  it("mantiene savingsRate anterior en null cuando no hubo ingresos", () => {
    const result = buildReportSummary(
      makeParams({
        transactions: [
          makeTransaction({ occurredAt: new Date("2026-07-10T15:00:00.000Z") }),
        ],
      })
    );

    expect(result.flow.previous.incomeMinor).toBe(0);
    expect(result.flow.previous.savingsRate).toBeNull();
  });

  it("clasifica gastos sin naturaleza y conserva exactamente el total", () => {
    const result = buildReportSummary(
      makeParams({
        transactions: [
          makeTransaction({ id: "fixed", amountMinor: 10, costNature: "fixed" }),
          makeTransaction({ id: "variable", amountMinor: 20, costNature: "variable" }),
          makeTransaction({ id: "uncategorized", amountMinor: 30, costNature: undefined }),
        ],
      })
    );
    const natureTotal =
      result.costNature.fixedMinor +
      result.costNature.variableMinor +
      result.costNature.uncategorizedMinor;

    expect(result.costNature.uncategorizedMinor).toBe(30);
    expect(natureTotal).toBe(result.flow.current.expenseMinor);
  });

  it("ordena el presupuesto total antes de los presupuestos por categoría", () => {
    const result = buildReportSummary(
      makeParams({
        budgets: [
          makeBudget({ id: "category" }),
          makeBudget({ id: "total", scope: "total", categoryId: undefined }),
        ],
      })
    );

    expect(result.budgetComparison.map((entry) => entry.budget.id)).toEqual([
      "total",
      "category",
    ]);
  });

  it("mantiene finitos los campos derivados con valores extremos", () => {
    const result = buildReportSummary(
      makeParams({
        transactions: [makeTransaction({ amountMinor: 900_000_000 })],
        budgets: [makeBudget({ limitMinor: 1_000_000_000 })],
      })
    );

    expect(Number.isFinite(result.categoryBreakdown[0].percentOfExpense!)).toBe(true);
    expect(Number.isFinite(result.budgetComparison[0].progress.progressRatio)).toBe(true);
    expect(
      result.trend.every((point) =>
        [point.incomeMinor, point.expenseMinor, point.netMinor].every(Number.isFinite)
      )
    ).toBe(true);
  });

  it("compara cada categoría con el mes anterior, también lo que no tiene categoría", () => {
    const july = new Date("2026-07-10T15:00:00.000Z");
    const result = buildReportSummary(makeParams({
      transactions: [
        makeTransaction({ amountMinor: 30 }),
        makeTransaction({ id: "none", categoryId: undefined, amountMinor: 20 }),
        makeTransaction({ id: "july", amountMinor: 12, occurredAt: july }),
        makeTransaction({ id: "july-none", categoryId: "deleted", amountMinor: 5, occurredAt: july }),
        makeTransaction({ id: "july-void", amountMinor: 99, status: "void", occurredAt: july }),
      ],
    }));
    expect(result.categoryBreakdown).toEqual([
      expect.objectContaining({ categoryId: "cat-1", icon: "cart", amountMinor: 30, previousAmountMinor: 12 }),
      expect.objectContaining({ categoryId: "uncategorized", amountMinor: 20, previousAmountMinor: 5 }),
    ]);
  });

  it("termina la tendencia en el periodKey solicitado y no en now", () => {
    const result = buildReportSummary(
      makeParams({ periodKey: "2025-02", now: new Date("2030-12-15T15:00:00.000Z") })
    );

    expect(result.trend.at(-1)?.periodKey).toBe("2025-02");
  });
});
