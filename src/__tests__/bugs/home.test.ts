// S-09.1: estas pruebas ahora ejercitan el selector real `buildDashboard`
// (src/features/home/buildDashboard.ts), en vez de la aritmética copiada a
// mano que tenía este archivo antes de que el selector existiera.

import { buildDashboard } from "../../features/home";
import { FinanceTransaction } from "../../models/FinanceTransaction";

const TIMEZONE = "America/Bogota";
const NOW = new Date("2026-08-20T17:00:00.000Z");
const PERIOD_KEY = "2026-08";

const makeTransaction = (
  overrides: Partial<FinanceTransaction> = {}
): FinanceTransaction => ({
  id: "tx",
  type: "expense",
  status: "posted",
  amountMinor: 0,
  currency: "COP",
  occurredAt: new Date("2026-08-01T17:00:00.000Z"),
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-01T17:00:00.000Z"),
  updatedAt: new Date("2026-08-01T17:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const dashboardFor = (transactions: FinanceTransaction[]) =>
  buildDashboard({
    periodKey: PERIOD_KEY,
    timezone: TIMEZONE,
    now: NOW,
    accounts: [],
    transactions,
    budgets: [],
    billOccurrences: [],
    bills: [],
  });

describe("Home: saldo y gráfico mensual usan solo el mes actual (plan §6.1, filas 1-2 — corregido en S-02.5)", () => {
  const fixture: FinanceTransaction[] = [
    makeTransaction({ id: "old-income", type: "income", amountMinor: 500000, occurredAt: new Date("2026-07-15T17:00:00.000Z") }),
    makeTransaction({ id: "old-expense", type: "expense", amountMinor: 300000, occurredAt: new Date("2026-07-15T17:00:00.000Z") }),
    makeTransaction({ id: "new-income", type: "income", amountMinor: 100000, occurredAt: new Date("2026-08-05T17:00:00.000Z") }),
    makeTransaction({ id: "new-expense", type: "expense", amountMinor: 40000, occurredAt: new Date("2026-08-05T17:00:00.000Z") }),
  ];

  it("el flujo neto refleja solo el mes actual, no todo el histórico", () => {
    const result = dashboardFor(fixture);
    // 100.000 - 40.000 = 60.000 (solo el mes actual, no 260.000 con el histórico).
    expect(result.flow.current.netMinor).toBe(60000);
  });

  it("ingresos y gastos del mes excluyen meses anteriores", () => {
    const result = dashboardFor(fixture);
    expect(result.flow.current.incomeMinor).toBe(100000);
    expect(result.flow.current.expenseMinor).toBe(40000);
  });
});

describe("Home: tasa de ahorro real, no income/(income+expense) (plan §6.1, fila 3 — corregido en S-02.5)", () => {
  it("calcula (ingreso - gasto) / ingreso, no income/(income+expense)", () => {
    const fixture: FinanceTransaction[] = [
      makeTransaction({ id: "income", type: "income", amountMinor: 100 }),
      makeTransaction({ id: "expense", type: "expense", amountMinor: 80 }),
    ];

    const result = dashboardFor(fixture);

    // Tasa de ahorro correcta: (100-80)/100 = 20%.
    // Antes: income/(income+expense) = 100/180 ≈ 56%.
    expect(result.flow.current.savingsRate).toBe(20);
  });

  it("puede ser negativa cuando el gasto supera el ingreso, sin recortarla a 0", () => {
    const fixture: FinanceTransaction[] = [
      makeTransaction({ id: "income", type: "income", amountMinor: 100 }),
      makeTransaction({ id: "expense", type: "expense", amountMinor: 150 }),
    ];

    const result = dashboardFor(fixture);
    expect(result.flow.current.savingsRate).toBe(-50);
  });

  it("es null cuando no hay ingreso, en vez de un 0% inventado", () => {
    const fixture: FinanceTransaction[] = [
      makeTransaction({ id: "expense", type: "expense", amountMinor: 50 }),
    ];

    const result = dashboardFor(fixture);
    expect(result.flow.current.savingsRate).toBeNull();
  });
});

describe("Home: 'Recientes' muestra las transacciones más nuevas del mes (plan §6.1, fila 4 — corregido en S-02.5)", () => {
  it("ordena descendente y usa ids estables, no las 3 más antiguas", () => {
    const day = (d: number) => new Date(`2026-08-${String(d).padStart(2, "0")}T17:00:00.000Z`);

    const fixture: FinanceTransaction[] = [
      makeTransaction({ id: "day-1", occurredAt: day(1) }),
      makeTransaction({ id: "day-5", occurredAt: day(5) }),
      makeTransaction({ id: "day-10", occurredAt: day(10) }),
      makeTransaction({ id: "day-15", occurredAt: day(15) }),
      makeTransaction({ id: "day-20", occurredAt: day(20) }),
    ];

    const result = dashboardFor(fixture);
    const ids = result.recentTransactions.map((tx) => tx.id);

    // Correcto: las 3 más recientes -> day-20, day-15, day-10.
    // Antes: ordenaba ascendente y cortaba -> day-1, day-5, day-10.
    expect(ids).toEqual(["day-20", "day-15", "day-10"]);
  });
});
