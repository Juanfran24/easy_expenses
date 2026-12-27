import { Budget } from "../../models/Budget";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { calculateBudgetProgress } from "./budgetProgressSelector";

const BOGOTA = "America/Bogota";
const NEW_YORK = "America/New_York";

const makeBudget = (overrides: Partial<Budget> = {}): Budget => ({
  id: "budget-1",
  periodKey: "2026-08",
  scope: "total",
  limitMinor: 500_000,
  currency: "COP",
  repeatsMonthly: false,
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
  amountMinor: 100_000,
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

describe("calculateBudgetProgress", () => {
  it("calcula el gasto, el restante y la proporción de un presupuesto total", () => {
    const transactions = [
      makeTransaction({ id: "tx-1", amountMinor: 125_000 }),
      makeTransaction({ id: "tx-2", amountMinor: 75_000 }),
    ];

    const result = calculateBudgetProgress(makeBudget(), transactions, {
      timezone: BOGOTA,
      now: new Date("2026-08-31T17:00:00.000Z"),
    });

    expect(result.spentMinor).toBe(200_000);
    expect(result.remainingMinor).toBe(300_000);
    expect(result.progressRatio).toBe(0.4);
  });

  it("excluye transferencias del gasto", () => {
    const transfer = makeTransaction({ type: "transfer", amountMinor: 200_000 });

    expect(
      calculateBudgetProgress(makeBudget(), [transfer], { timezone: BOGOTA }).spentMinor
    ).toBe(0);
  });

  it("excluye transacciones pendientes y anuladas", () => {
    const transactions = [
      makeTransaction({ id: "tx-pending", status: "pending", amountMinor: 100_000 }),
      makeTransaction({ id: "tx-void", status: "void", amountMinor: 200_000 }),
    ];

    expect(
      calculateBudgetProgress(makeBudget(), transactions, { timezone: BOGOTA }).spentMinor
    ).toBe(0);
  });

  it("excluye ingresos y admite una lista vacía sin lanzar", () => {
    const income = makeTransaction({ type: "income", amountMinor: 200_000 });

    expect(
      calculateBudgetProgress(makeBudget(), [income], { timezone: BOGOTA }).spentMinor
    ).toBe(0);
    expect(
      calculateBudgetProgress(makeBudget(), [], { timezone: BOGOTA }).spentMinor
    ).toBe(0);
  });

  it("incluye únicamente gastos de la categoría del presupuesto", () => {
    const budget = makeBudget({ scope: "category", categoryId: "cat-1" });
    const transactions = [
      makeTransaction({ id: "tx-cat-1", categoryId: "cat-1", amountMinor: 100_000 }),
      makeTransaction({ id: "tx-cat-2", categoryId: "cat-2", amountMinor: 200_000 }),
    ];

    expect(
      calculateBudgetProgress(budget, transactions, { timezone: BOGOTA }).spentMinor
    ).toBe(100_000);
  });

  it("respeta los límites del periodo en America/Bogota", () => {
    const transactions = [
      makeTransaction({
        id: "tx-august",
        occurredAt: new Date("2026-09-01T04:59:59.000Z"),
        amountMinor: 100_000,
      }),
      makeTransaction({
        id: "tx-september",
        occurredAt: new Date("2026-09-01T05:00:00.000Z"),
        amountMinor: 200_000,
      }),
    ];

    expect(
      calculateBudgetProgress(makeBudget(), transactions, { timezone: BOGOTA }).spentMinor
    ).toBe(100_000);
  });

  it("asigna el periodo por la hora local durante el cambio de horario en New York", () => {
    const budget = makeBudget({ periodKey: "2026-10" });
    const transactions = [
      makeTransaction({
        id: "tx-october",
        occurredAt: new Date("2026-11-01T03:59:59.000Z"),
        amountMinor: 100_000,
      }),
      makeTransaction({
        id: "tx-november",
        occurredAt: new Date("2026-11-01T04:00:00.000Z"),
        amountMinor: 200_000,
      }),
    ];

    expect(
      calculateBudgetProgress(budget, transactions, { timezone: NEW_YORK }).spentMinor
    ).toBe(100_000);
  });

  it("calcula el ritmo y la proyección saludable en un periodo en curso", () => {
    const budget = makeBudget({ periodKey: "2026-06", limitMinor: 500_000 });
    const expense = makeTransaction({
      occurredAt: new Date("2026-06-10T17:00:00.000Z"),
      amountMinor: 150_000,
    });

    const result = calculateBudgetProgress(budget, [expense], {
      timezone: BOGOTA,
      now: new Date("2026-06-15T17:00:00.000Z"),
    });

    expect(result.expectedPaceRatio).toBe(0.5);
    expect(result.projectedSpentMinor).toBe(300_000);
    expect(result.status).toBe("healthy");
  });

  it("evita dividir por cero antes de que empiece el periodo", () => {
    const result = calculateBudgetProgress(makeBudget({ periodKey: "2026-09" }), [], {
      timezone: BOGOTA,
      now: new Date("2026-08-15T17:00:00.000Z"),
    });

    expect(result.expectedPaceRatio).toBe(0);
    expect(result.projectedSpentMinor).toBe(0);
    expect(Number.isFinite(result.projectedSpentMinor)).toBe(true);
  });

  it("usa el mes completo sin extrapolar cuando el periodo ya terminó", () => {
    const expense = makeTransaction({ amountMinor: 175_000 });
    const result = calculateBudgetProgress(makeBudget(), [expense], {
      timezone: BOGOTA,
      now: new Date("2026-09-01T17:00:00.000Z"),
    });

    expect(result.expectedPaceRatio).toBe(1);
    expect(result.projectedSpentMinor).toBe(175_000);
  });

  it("marca exceeded cuando el gasto supera el límite", () => {
    const expense = makeTransaction({ amountMinor: 600_000 });
    const result = calculateBudgetProgress(makeBudget(), [expense], {
      timezone: BOGOTA,
      now: new Date("2026-07-15T17:00:00.000Z"),
    });

    expect(result.status).toBe("exceeded");
  });

  it("marca atRisk cuando la proyección supera el límite", () => {
    const expense = makeTransaction({ amountMinor: 200_000 });
    const result = calculateBudgetProgress(makeBudget(), [expense], {
      timezone: BOGOTA,
      now: new Date("2026-08-10T17:00:00.000Z"),
    });

    expect(result.spentMinor).toBeLessThan(500_000);
    expect(result.projectedSpentMinor).toBeGreaterThan(500_000);
    expect(result.status).toBe("atRisk");
  });

  it("marca healthy cuando el gasto y la proyección están bajo el límite", () => {
    const expense = makeTransaction({ amountMinor: 100_000 });
    const result = calculateBudgetProgress(makeBudget(), [expense], {
      timezone: BOGOTA,
      now: new Date("2026-08-31T17:00:00.000Z"),
    });

    expect(result.spentMinor).toBeLessThan(500_000);
    expect(result.projectedSpentMinor).toBeLessThan(500_000);
    expect(result.status).toBe("healthy");
  });
});
