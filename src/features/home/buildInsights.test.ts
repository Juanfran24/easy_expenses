import { FinanceTransaction } from "../../models/FinanceTransaction";
import { buildDashboard, BuildDashboardParams } from "./buildDashboard";
import { buildInsights, BuildInsightsParams } from "./buildInsights";

const TIMEZONE = "America/Bogota";
// 2026-08-10T15:00:00Z = 2026-08-10 10:00 en Bogota (UTC-5, sin horario de verano).
const NOW = new Date("2026-08-10T15:00:00.000Z");
const PERIOD_KEY = "2026-08";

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
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-10T15:00:00.000Z"),
  updatedAt: new Date("2026-08-10T15:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

// Construye un Dashboard real (no un mock a mano) con buildDashboard (S-09.1)
// para que buildInsights se pruebe contra la misma forma de datos que
// recibirá en producción — mismo criterio que HomeV2 (S-09.2), que también
// llama a buildDashboard una sola vez y le pasa el resultado a lo siguiente.
const makeDashboardParams = (
  overrides: Partial<BuildDashboardParams> = {}
): BuildDashboardParams => ({
  periodKey: PERIOD_KEY,
  timezone: TIMEZONE,
  now: NOW,
  accounts: [],
  transactions: [],
  budgets: [],
  billOccurrences: [],
  bills: [],
  ...overrides,
});

const makeInsightsParams = (
  dashboardOverrides: Partial<BuildDashboardParams> = {}
): BuildInsightsParams => {
  const dashboardParams = makeDashboardParams(dashboardOverrides);
  return {
    dashboard: buildDashboard(dashboardParams),
    transactions: dashboardParams.transactions,
    timezone: TIMEZONE,
    baseCurrency: "COP",
  };
};

describe("buildInsights", () => {
  it("sin ninguna regla aplicable, devuelve un arreglo vacío", () => {
    expect(buildInsights(makeInsightsParams())).toEqual([]);
  });

  it("no repite los pagos próximos ni los presupuestos en riesgo, que Inicio ya muestra", () => {
    const common = { currency: "COP" as const, createdBy: "u1", createdAt: NOW, updatedAt: NOW, schemaVersion: 2 as const };
    const params = makeInsightsParams({
      bills: [{ ...common, id: "bill-1", name: "Arriendo", defaultAmountMinor: 80_000, categoryId: "cat-1", recurrence: null, reminderOffsetsDays: [], timezone: TIMEZONE, active: true }],
      billOccurrences: [{ id: "occ-1", billId: "bill-1", dueAt: NOW, amountMinor: 80_000, status: "scheduled", createdAt: NOW, updatedAt: NOW, schemaVersion: 2 }],
      budgets: [{ ...common, id: "budget-1", periodKey: PERIOD_KEY, scope: "category", categoryId: "cat-1", limitMinor: 10_000, repeatsMonthly: false }],
      transactions: [makeTransaction()],
    });

    expect(params.dashboard.obligations.upcoming).toHaveLength(1);
    expect(params.dashboard.budgetsAtRisk).toHaveLength(1);
    expect(buildInsights(params)).toEqual([]);
  });

  describe("regla de tendencia de gasto variable", () => {
    const variableTx = (
      periodMonth: string,
      amountMinor: number,
      idSuffix: string
    ): FinanceTransaction =>
      makeTransaction({
        id: `tx-variable-${idSuffix}`,
        costNature: "variable",
        amountMinor,
        occurredAt: new Date(`${periodMonth}-15T15:00:00.000Z`),
      });

    it("el gasto variable bajó frente al mes anterior", () => {
      const insights = buildInsights(
        makeInsightsParams({
          transactions: [
            variableTx("2026-08", 80_000, "current"), // mes actual
            variableTx("2026-07", 100_000, "previous"), // mes anterior
          ],
        })
      );

      expect(insights).toEqual([
        {
          id: "variableExpenseTrend",
          message: "Tu gasto del día a día bajó 20 % frente al mes anterior.",
          navigation: {
            period: "thisMonth",
            transactionType: "expense",
            status: "posted",
            costNature: "variable",
          },
        },
      ]);
    });

    it("el gasto variable subió frente al mes anterior", () => {
      const insights = buildInsights(
        makeInsightsParams({
          transactions: [
            variableTx("2026-08", 120_000, "current"),
            variableTx("2026-07", 100_000, "previous"),
          ],
        })
      );

      expect(insights[0].message).toBe("Tu gasto del día a día subió 20 % frente al mes anterior.");
    });

    it("sin gasto variable el mes anterior, no genera el insight (no hay base de comparación)", () => {
      const insights = buildInsights(
        makeInsightsParams({
          transactions: [variableTx("2026-08", 50_000, "current")],
        })
      );

      expect(insights).toEqual([]);
    });

    it("un cambio que redondea a 0% no genera el insight", () => {
      const insights = buildInsights(
        makeInsightsParams({
          transactions: [
            variableTx("2026-08", 100_400, "current"),
            variableTx("2026-07", 100_000, "previous"),
          ],
        })
      );

      expect(insights).toEqual([]);
    });

    it("cuenta lo que no está marcado e ignora lo que se repite", () => {
      const insights = buildInsights(
        makeInsightsParams({
          transactions: [
            variableTx("2026-08", 80_000, "current"),
            makeTransaction({
              id: "tx-sin-marcar",
              occurredAt: new Date("2026-08-20T15:00:00.000Z"),
              amountMinor: 40_000,
            }),
            makeTransaction({
              id: "tx-arriendo",
              costNature: "fixed",
              occurredAt: new Date("2026-08-20T15:00:00.000Z"),
              amountMinor: 999_999,
            }),
            variableTx("2026-07", 100_000, "previous"),
          ],
        })
      );

      expect(insights[0].message).toBe("Tu gasto del día a día subió 20 % frente al mes anterior.");
    });
  });
});
