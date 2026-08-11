// S-00.3 — evidencia ejecutable de bugs vigentes documentados en el plan §6.1
// (Home), antes de tocarlos. Cada `test.failing` copia la aritmética actual
// TAL COMO ESTÁ en la pantalla (no la refactoriza ni la exporta) y afirma el
// comportamiento correcto según el plan; falla hoy a propósito.
//
// Si una sesión posterior corrige el bug real y esta prueba empieza a pasar,
// Jest la reporta como error ("Failing test passed even though it was
// supposed to fail") — esa es la señal para retirar `.failing` y borrar la
// copia, no un recordatorio manual.
//
// No se importa nada de src/screens/Home: la lógica vive dentro del
// componente (closures sobre setState), no es una función pura exportada
// todavía. Extraerla a un selector real es alcance de PR-09 (S-09.1,
// `buildDashboard`), no de esta sesión de solo-pruebas.

import { Transaction } from "../../models/Transaction";

const makeTransaction = (overrides: Partial<Transaction>): Transaction => ({
  id: overrides.id ?? "tx",
  name: "Transacción",
  amount: 0,
  date: new Date(),
  category: "cat-1",
  type: "gasto",
  paymentMethod: "cash",
  ...overrides,
});

// Copia literal de src/screens/Home/index.tsx (calculateBalanceAndChartData,
// líneas 40-97 al momento de escribir esto), sin el setState: solo la
// aritmética. No filtra por periodo — ese es exactamente el bug.
const currentHomeBalanceAndChart = (transactions: Transaction[]) => {
  let totalIncome = 0;
  let totalExpenses = 0;
  transactions.forEach((transaction) => {
    if (transaction.type === "ingreso") {
      totalIncome += transaction.amount;
    } else if (transaction.type === "gasto") {
      totalExpenses += transaction.amount;
    }
  });
  const availableBalance = totalIncome - totalExpenses;

  const total = totalIncome + totalExpenses;
  const incomePercentage =
    total > 0 ? Math.round((totalIncome / total) * 100) : 0;

  return { totalIncome, totalExpenses, availableBalance, incomePercentage };
};

// Copia literal de getRecentTransactions (líneas 99-109): sí filtra por mes
// actual, pero ordena ascendente y toma los 3 primeros -> devuelve las 3 MÁS
// ANTIGUAS del mes, no las más recientes.
const currentHomeRecentTransactions = (transactions: Transaction[]) => {
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const currentMonthTransactions = transactions.filter(
    (transaction) => new Date(transaction.date) >= firstDayOfMonth
  );
  const sorted = currentMonthTransactions.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  return sorted.slice(0, 3);
};

describe("bug: saldo y gráfico mensual de Home usan histórico completo (plan §6.1, filas 1-2)", () => {
  // "Saldo disponible" y "Ingresos vs gastos del mes" comparten la misma
  // función (calculateBalanceAndChartData) y por eso comparten el mismo bug
  // raíz: ninguna filtra por periodo. Se corrige en S-02.5 (hotfix acotado
  // al modelo actual) y queda definitivo en S-09.1 (buildDashboard, PR-09).
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 5);

  const fixture: Transaction[] = [
    makeTransaction({ id: "old-income", type: "ingreso", amount: 500000, date: lastMonth }),
    makeTransaction({ id: "old-expense", type: "gasto", amount: 300000, date: lastMonth }),
    makeTransaction({ id: "new-income", type: "ingreso", amount: 100000, date: thisMonth }),
    makeTransaction({ id: "new-expense", type: "gasto", amount: 40000, date: thisMonth }),
  ];

  test.failing(
    "el saldo debería reflejar solo el mes actual, no todo el histórico (S-02.5)",
    () => {
      const { availableBalance } = currentHomeBalanceAndChart(fixture);
      // Correcto: 100.000 - 40.000 = 60.000 (solo el mes actual).
      // Hoy: (500.000+100.000) - (300.000+40.000) = 260.000 (histórico completo).
      expect(availableBalance).toBe(60000);
    }
  );

  test.failing(
    "el gráfico 'Ingresos vs gastos del mes' debería excluir meses anteriores (S-02.5)",
    () => {
      const { totalIncome, totalExpenses } = currentHomeBalanceAndChart(fixture);
      expect(totalIncome).toBe(100000);
      expect(totalExpenses).toBe(40000);
    }
  );
});

describe("bug: el donut de Home usa income/(income+expense) en vez de tasa de ahorro (plan §6.1, fila 3)", () => {
  test.failing(
    "el indicador 'positivo' debería ser la tasa de ahorro (ingreso-gasto)/ingreso, no income/(income+expense) (S-02.5)",
    () => {
      const fixture: Transaction[] = [
        makeTransaction({ id: "income", type: "ingreso", amount: 100 }),
        makeTransaction({ id: "expense", type: "gasto", amount: 80 }),
      ];

      const { incomePercentage } = currentHomeBalanceAndChart(fixture);

      // Tasa de ahorro correcta: (100-80)/100 = 20%.
      // Hoy: income/(income+expense) = 100/180 ≈ 56%.
      const expectedSavingsRate = 20;
      expect(incomePercentage).toBe(expectedSavingsRate);
    }
  );
});

describe("bug: 'Recientes' de Home muestra las transacciones más antiguas del mes (plan §6.1, fila 4)", () => {
  test.failing(
    "debería mostrar las 3 más recientes del mes, no las 3 más antiguas (S-02.5)",
    () => {
      const now = new Date();
      const day = (d: number) => new Date(now.getFullYear(), now.getMonth(), d);

      const fixture: Transaction[] = [
        makeTransaction({ id: "day-1", date: day(1) }),
        makeTransaction({ id: "day-5", date: day(5) }),
        makeTransaction({ id: "day-10", date: day(10) }),
        makeTransaction({ id: "day-15", date: day(15) }),
        makeTransaction({ id: "day-20", date: day(20) }),
      ];

      const result = currentHomeRecentTransactions(fixture);
      const ids = result.map((tx) => tx.id);

      // Correcto: las 3 más recientes -> day-20, day-15, day-10.
      // Hoy: ordena ascendente y corta -> day-1, day-5, day-10.
      expect(ids).toEqual(["day-20", "day-15", "day-10"]);
    }
  );
});
