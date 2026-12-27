import { Budget } from "../../models/Budget";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { dateKeyInTimeZone, periodKeyInTimeZone } from "../../utils";

export type BudgetHealthStatus = "healthy" | "atRisk" | "exceeded";

export interface BudgetProgress {
  spentMinor: number;
  remainingMinor: number;
  progressRatio: number;
  expectedPaceRatio: number;
  projectedSpentMinor: number;
  status: BudgetHealthStatus;
}
export interface BudgetProgressParams {
  timezone: string;
  now?: Date;
}

// Días reales del mes de periodKey ("YYYY-MM") — aritmética de calendario
// pura, sin zona horaria involucrada (a diferencia de recurrenceEngine.ts,
// que sí necesita zona horaria porque ancla series de ocurrencias a un
// instante real). Mismo resultado que lastDayOfMonth(year, month0) de
// recurrenceEngine.ts pero expresado sobre el string periodKey en vez de
// year/month0 separados — no vale la pena extraer una sola línea de
// aritmética sin riesgo de DST a un módulo compartido.
const daysInMonth = (periodKey: string): number => {
  const [yearStr, monthStr] = periodKey.split("-");
  return new Date(Date.UTC(Number(yearStr), Number(monthStr), 0)).getUTCDate();
};

// Día del periodo ya transcurrido, según la zona horaria del ESPACIO
// (plan §9.1), comparando periodKey como string (mismo formato "YYYY-MM"
// en ambos lados, comparación lexicográfica = cronológica): si `now` cae
// en un periodo anterior al del presupuesto, todavía no ha empezado (0
// días transcurridos); si cae en uno posterior, ya terminó por completo
// (todos los días transcurridos); si cae en el mismo periodo, es el día
// del mes de `now` en esa zona horaria.
const daysElapsedInPeriod = (periodKey: string, timezone: string, now: Date): number => {
  const total = daysInMonth(periodKey);
  const nowPeriodKey = periodKeyInTimeZone(now, timezone);
  if (nowPeriodKey < periodKey) return 0;
  if (nowPeriodKey > periodKey) return total;
  return Number(dateKeyInTimeZone(now, timezone).slice(8, 10));
};
// Plan §8.5: "excluye transferencias, transacciones pendientes y
// anuladas, y por defecto reembolsos no modelados" — `status !== "posted"`
// cubre pendientes/anuladas, `type !== "expense"` cubre transferencias (e
// ingresos). No hay ninguna forma de "reembolso" en el modelo (no existe
// un TransactionType distinto ni una relación de reversa más allá de
// `status: "void"`, ya cubierto), así que no hace falta lógica extra: el
// "por defecto" del plan es exactamente "no hacer nada especial".
const isTransactionInBudgetScope = (
  transaction: FinanceTransaction,
  budget: Pick<Budget, "periodKey" | "scope" | "categoryId">,
  timezone: string
): boolean =>
  transaction.status === "posted" &&
  transaction.type === "expense" &&
  periodKeyInTimeZone(transaction.occurredAt, timezone) === budget.periodKey &&
  (budget.scope === "total" || transaction.categoryId === budget.categoryId);

export const calculateBudgetProgress = (
  budget: Pick<Budget, "periodKey" | "scope" | "categoryId" | "limitMinor">,
  transactions: FinanceTransaction[],
  params: BudgetProgressParams
): BudgetProgress => {
  const { timezone, now = new Date() } = params;

  const spentMinor = transactions
    .filter((transaction) => isTransactionInBudgetScope(transaction, budget, timezone))
    .reduce((sum, transaction) => sum + transaction.amountMinor, 0);

  const total = daysInMonth(budget.periodKey);
  const elapsed = daysElapsedInPeriod(budget.periodKey, timezone, now);

  const expectedPaceRatio = elapsed / total;
  const projectedSpentMinor =
    elapsed === 0 ? spentMinor : Math.round((spentMinor / elapsed) * total);

  const progressRatio = spentMinor / budget.limitMinor;
  const remainingMinor = budget.limitMinor - spentMinor;

  const status: BudgetHealthStatus =
    spentMinor > budget.limitMinor
      ? "exceeded"
      : projectedSpentMinor > budget.limitMinor
        ? "atRisk"
        : "healthy";

  return {
    spentMinor,
    remainingMinor,
    progressRatio,
    expectedPaceRatio,
    projectedSpentMinor,
    status,
  };
};
