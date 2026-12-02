// S-00.3 — evidencia ejecutable del bug de Reportes documentado en el plan
// §6.1: "'Presupuesto del mes' muestra ingresos". El concepto de presupuesto
// real no existía entonces y la pantalla v1 reutilizaba literalmente el total
// de ingresos bajo esa etiqueta.
//
// Nota 2026-08-18: por ADR-0013, Reportes v1 queda congelado a propósito para
// usuarios sin migrar. El fix real de S-10.2 vive en buildReportSummary y
// ReportsV2, donde el límite configurado en Budget se mantiene independiente
// de los ingresos del período.

import { buildReportSummary } from "../../features/reports/buildReportSummary";
import { Budget } from "../../models/Budget";
import { FinanceTransaction } from "../../models/FinanceTransaction";

test("el presupuesto real de PR-08 nunca coincide con los ingresos del período (S-10.2)", () => {
  const configuredLimitMinor = 750_000;
  const budget: Budget = {
    id: "budget-total",
    periodKey: "2026-08",
    scope: "total",
    limitMinor: configuredLimitMinor,
    currency: "COP",
    repeatsMonthly: false,
    createdBy: "u1",
    createdAt: new Date("2026-08-01"),
    updatedAt: new Date("2026-08-01"),
    schemaVersion: 2,
  };
  const income: FinanceTransaction = {
    id: "income",
    type: "income",
    status: "posted",
    amountMinor: 2_000_000,
    currency: "COP",
    occurredAt: new Date("2026-08-05T15:00:00.000Z"),
    accountId: "acc-1",
    createdBy: "u1",
    updatedBy: "u1",
    createdAt: new Date("2026-08-05"),
    updatedAt: new Date("2026-08-05"),
    schemaVersion: 2,
  };

  const summary = buildReportSummary({
    periodKey: "2026-08",
    timezone: "America/Bogota",
    now: new Date("2026-08-18T15:00:00.000Z"),
    transactions: [income],
    budgets: [budget],
    categories: [],
  });

  expect(summary.budgetComparison[0].budget.limitMinor).toBe(configuredLimitMinor);
  expect(summary.budgetComparison[0].budget.limitMinor).not.toBe(
    summary.flow.current.incomeMinor
  );
});
