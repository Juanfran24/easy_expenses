import { formatMoney } from "../../domain/money";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { Budget } from "../../models/Budget";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { buildDashboard, BuildDashboardParams } from "./buildDashboard";
import { buildInsights, BuildInsightsParams } from "./buildInsights";

const TIMEZONE = "America/Bogota";
// 2026-08-10T15:00:00Z = 2026-08-10 10:00 en Bogota (UTC-5, sin horario de verano).
const NOW = new Date("2026-08-10T15:00:00.000Z");
const PERIOD_KEY = "2026-08";

const weekdayLabel = (date: Date): string =>
  new Intl.DateTimeFormat("es-CO", { weekday: "long", timeZone: TIMEZONE }).format(date);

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

const makeBudget = (overrides: Partial<Budget> = {}): Budget => ({
  id: "budget-1",
  periodKey: PERIOD_KEY,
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

const makeBill = (overrides: Partial<Bill> = {}): Bill => ({
  id: "bill-1",
  name: "Transporte fijo",
  defaultAmountMinor: 80_000,
  currency: "COP",
  categoryId: "cat-bill",
  defaultAccountId: null,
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
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-12T15:00:00.000Z"),
  amountMinor: 80_000,
  status: "scheduled",
  createdAt: new Date("2026-08-01T00:00:00.000Z"),
  updatedAt: new Date("2026-08-01T00:00:00.000Z"),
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
  dashboardOverrides: Partial<BuildDashboardParams> = {},
  paramOverrides: Partial<BuildInsightsParams> = {}
): BuildInsightsParams => {
  const dashboardParams = makeDashboardParams(dashboardOverrides);
  return {
    dashboard: buildDashboard(dashboardParams),
    transactions: dashboardParams.transactions,
    timezone: TIMEZONE,
    now: NOW,
    baseCurrency: "COP",
    categoryNameById: { "cat-1": "Transporte" },
    ...paramOverrides,
  };
};

describe("buildInsights", () => {
  it("sin ninguna regla aplicable, devuelve un arreglo vacío", () => {
    expect(buildInsights(makeInsightsParams())).toEqual([]);
  });

  describe("regla de ritmo de presupuesto", () => {
    it("un presupuesto de categoría por encima del ritmo esperado genera el insight con navegación a Movimientos filtrados", () => {
      // Día 10 de un periodo de 30 días (abril) = ritmo esperado 10/30. Gasto
      // al 40% del límite = 0.4 / (10/30) - 1 = 20% por encima del ritmo.
      const aprilNow = new Date("2026-04-10T15:00:00.000Z");
      const insights = buildInsights(
        makeInsightsParams(
          {
            periodKey: "2026-04",
            now: aprilNow,
            budgets: [makeBudget({ periodKey: "2026-04", limitMinor: 100_000 })],
            transactions: [
              makeTransaction({
                occurredAt: new Date("2026-04-10T15:00:00.000Z"),
                amountMinor: 40_000,
              }),
            ],
          },
          { now: aprilNow }
        )
      );

      expect(insights).toEqual([
        {
          id: "budgetPace",
          message: "Transporte está 20% por encima del ritmo esperado para el día 10.",
          navigation: {
            type: "transactions",
            categoryId: "cat-1",
            period: "thisMonth",
            transactionType: "expense",
            status: "posted",
          },
        },
      ]);
    });

    it("un presupuesto de alcance total no genera el insight de ritmo (el estilo exige una categoría)", () => {
      const aprilNow = new Date("2026-04-10T15:00:00.000Z");
      const insights = buildInsights(
        makeInsightsParams(
          {
            periodKey: "2026-04",
            now: aprilNow,
            budgets: [
              makeBudget({
                periodKey: "2026-04",
                scope: "total",
                categoryId: undefined,
                limitMinor: 100_000,
              }),
            ],
            transactions: [
              makeTransaction({
                occurredAt: new Date("2026-04-10T15:00:00.000Z"),
                amountMinor: 40_000,
              }),
            ],
          },
          { now: aprilNow }
        )
      );

      expect(insights).toEqual([]);
    });

    it("con varios presupuestos de categoría en riesgo, elige el de mayor sobrecosto de ritmo", () => {
      const aprilNow = new Date("2026-04-10T15:00:00.000Z");
      const insights = buildInsights(
        makeInsightsParams(
          {
            periodKey: "2026-04",
            now: aprilNow,
            budgets: [
              makeBudget({ id: "budget-1", periodKey: "2026-04", categoryId: "cat-1", limitMinor: 100_000 }),
              makeBudget({ id: "budget-2", periodKey: "2026-04", categoryId: "cat-2", limitMinor: 100_000 }),
            ],
            transactions: [
              // cat-1: 40% gastado → 20% de sobrecosto (ver caso anterior).
              makeTransaction({
                id: "tx-cat1",
                categoryId: "cat-1",
                occurredAt: new Date("2026-04-10T15:00:00.000Z"),
                amountMinor: 40_000,
              }),
              // cat-2: 60% gastado → (0.6/0.3333 - 1) * 100 = 80% de sobrecosto.
              makeTransaction({
                id: "tx-cat2",
                categoryId: "cat-2",
                occurredAt: new Date("2026-04-10T15:00:00.000Z"),
                amountMinor: 60_000,
              }),
            ],
          },
          {
            now: aprilNow,
            categoryNameById: { "cat-1": "Transporte", "cat-2": "Mercado" },
          }
        )
      );

      expect(insights).toHaveLength(1);
      expect(insights[0].message).toBe(
        "Mercado está 80% por encima del ritmo esperado para el día 10."
      );
      expect(insights[0].navigation).toEqual({
        type: "transactions",
        categoryId: "cat-2",
        period: "thisMonth",
        transactionType: "expense",
        status: "posted",
      });
    });
  });

  describe("regla de obligaciones próximas", () => {
    it("cuenta y suma las obligaciones de los próximos 7 días, con corte en el día de la última", () => {
      const bill = makeBill({ id: "bill-1", currency: "COP" });
      const occFar = makeOccurrence({
        id: "occ-far",
        billId: "bill-1",
        dueAt: new Date("2026-08-15T15:00:00.000Z"), // 5 días después de NOW
        amountMinor: 100_000,
      });
      const occNear = makeOccurrence({
        id: "occ-near",
        billId: "bill-1",
        dueAt: new Date("2026-08-12T15:00:00.000Z"), // 2 días después de NOW
        amountMinor: 80_000,
      });

      const insights = buildInsights(
        makeInsightsParams({
          bills: [bill],
          billOccurrences: [occFar, occNear],
        })
      );

      const expectedWeekday = weekdayLabel(occFar.dueAt);
      expect(insights).toEqual([
        {
          id: "obligationsDueSoon",
          message: `Tienes 2 pagos programados por ${formatMoney(180_000, "COP")} antes del ${expectedWeekday}.`,
          navigation: { type: "obligations" },
        },
      ]);
    });

    it("con una sola obligación, usa singular en el mensaje", () => {
      const bill = makeBill({ id: "bill-1", currency: "COP" });
      const occ = makeOccurrence({
        id: "occ-1",
        billId: "bill-1",
        dueAt: new Date("2026-08-15T15:00:00.000Z"),
        amountMinor: 80_000,
      });

      const insights = buildInsights(
        makeInsightsParams({ bills: [bill], billOccurrences: [occ] })
      );

      const expectedWeekday = weekdayLabel(occ.dueAt);
      expect(insights[0].message).toBe(
        `Tienes 1 pago programado por ${formatMoney(80_000, "COP")} antes del ${expectedWeekday}.`
      );
    });

    it("si la obligación más lejana vence hoy, usa la frase 'vence(n) hoy' en vez de un día de la semana", () => {
      const bill = makeBill({ id: "bill-1", currency: "COP" });
      const occToday = makeOccurrence({
        id: "occ-today",
        billId: "bill-1",
        dueAt: new Date("2026-08-10T20:00:00.000Z"), // sigue siendo 10 de agosto en Bogota
        amountMinor: 50_000,
      });

      const insights = buildInsights(
        makeInsightsParams({ bills: [bill], billOccurrences: [occToday] })
      );

      expect(insights[0].message).toBe(
        `Tienes 1 pago programado por ${formatMoney(50_000, "COP")} que vence hoy.`
      );
    });

    it("ignora ocurrencias en una moneda distinta a la del espacio", () => {
      const bill = makeBill({ id: "bill-usd", currency: "USD" });
      const occ = makeOccurrence({
        id: "occ-usd",
        billId: "bill-usd",
        dueAt: new Date("2026-08-12T15:00:00.000Z"),
        amountMinor: 5_000,
      });

      const insights = buildInsights(
        makeInsightsParams({ bills: [bill], billOccurrences: [occ] })
      );

      expect(insights).toEqual([]);
    });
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
          message: "El gasto variable bajó 20% frente al mes anterior.",
          navigation: {
            type: "transactions",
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

      expect(insights[0].message).toBe("El gasto variable subió 20% frente al mes anterior.");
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

    it("ignora transacciones sin costNature (fijo/variable no marcado) al calcular el total", () => {
      // Una transacción grande sin costNature conviviendo con la marcada
      // "variable": si el selector la incluyera por error, el total (y el
      // signo/magnitud del cambio) sería completamente distinto al 20% de
      // bajada esperado — prueba directa de que se excluye, no solo de que
      // el resultado "da igual".
      const insights = buildInsights(
        makeInsightsParams({
          transactions: [
            variableTx("2026-08", 80_000, "current"),
            makeTransaction({
              id: "tx-sin-marcar",
              occurredAt: new Date("2026-08-20T15:00:00.000Z"),
              amountMinor: 999_999,
            }),
            variableTx("2026-07", 100_000, "previous"),
          ],
        })
      );

      expect(insights[0].message).toBe("El gasto variable bajó 20% frente al mes anterior.");
    });
  });

  describe("máximo dos insights y prioridad", () => {
    it("con las tres reglas aplicables, muestra solo dos: obligaciones y presupuesto (prioridad fija)", () => {
      const aprilNow = new Date("2026-04-10T15:00:00.000Z");
      const bill = makeBill({ id: "bill-1", currency: "COP" });
      const occ = makeOccurrence({
        id: "occ-1",
        billId: "bill-1",
        dueAt: new Date("2026-04-12T15:00:00.000Z"),
        amountMinor: 50_000,
      });

      const insights = buildInsights(
        makeInsightsParams(
          {
            periodKey: "2026-04",
            now: aprilNow,
            bills: [bill],
            billOccurrences: [occ],
            budgets: [makeBudget({ periodKey: "2026-04", limitMinor: 100_000 })],
            transactions: [
              makeTransaction({
                id: "tx-budget",
                occurredAt: new Date("2026-04-10T15:00:00.000Z"),
                amountMinor: 40_000,
              }),
              variableTxForApril("2026-04", 80_000, "current"),
              variableTxForApril("2026-03", 100_000, "previous"),
            ],
          },
          { now: aprilNow }
        )
      );

      expect(insights).toHaveLength(2);
      expect(insights.map((insight) => insight.id)).toEqual(["obligationsDueSoon", "budgetPace"]);
    });

    it("sin obligaciones, muestra presupuesto y tendencia de gasto variable (siguiente prioridad)", () => {
      const aprilNow = new Date("2026-04-10T15:00:00.000Z");

      const insights = buildInsights(
        makeInsightsParams(
          {
            periodKey: "2026-04",
            now: aprilNow,
            budgets: [makeBudget({ periodKey: "2026-04", limitMinor: 100_000 })],
            transactions: [
              makeTransaction({
                id: "tx-budget",
                occurredAt: new Date("2026-04-10T15:00:00.000Z"),
                amountMinor: 40_000,
              }),
              variableTxForApril("2026-04", 80_000, "current"),
              variableTxForApril("2026-03", 100_000, "previous"),
            ],
          },
          { now: aprilNow }
        )
      );

      expect(insights.map((insight) => insight.id)).toEqual(["budgetPace", "variableExpenseTrend"]);
    });
  });
});

// Helper de nivel de módulo (fuera del describe de tendencia) para el bloque
// de prioridad, que necesita transacciones de gasto variable en abril/marzo
// en vez de agosto/julio.
function variableTxForApril(
  periodMonth: string,
  amountMinor: number,
  idSuffix: string
): FinanceTransaction {
  return makeTransaction({
    id: `tx-variable-${idSuffix}`,
    costNature: "variable",
    amountMinor,
    occurredAt: new Date(`${periodMonth}-15T15:00:00.000Z`),
  });
}
