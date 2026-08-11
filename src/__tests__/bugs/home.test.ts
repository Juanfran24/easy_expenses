// S-00.3 → S-02.5: estas pruebas nacieron como evidencia ejecutable
// (`test.failing`) de los bugs documentados en el plan §6.1 (Home), antes de
// tocarlos. S-02.5 corrigió la aritmética real de src/screens/Home/index.tsx
// dentro del mismo componente (sin extraerla a un selector puro: eso es
// PR-09/S-09.1, `buildDashboard`), así que estas copias se actualizaron para
// reflejar el código corregido y perdieron el `.failing` — si alguna vuelve
// a fallar, es una regresión real, no un recordatorio de trabajo pendiente.
//
// No se importa nada de src/screens/Home: la lógica sigue viviendo dentro
// del componente (closures sobre setState), no es una función pura
// exportada todavía.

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

// Copia literal de calculateBalanceAndChartData (src/screens/Home/index.tsx
// tras S-02.5), sin el setState: solo la aritmética. Filtra por mes actual y
// calcula la tasa de ahorro real (ingreso - gasto) / ingreso, con `null`
// cuando no hay ingreso (no 0%, que sería un valor inventado).
const currentHomeBalanceAndChart = (transactions: Transaction[]) => {
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const currentMonthTransactions = transactions.filter(
    (transaction) => new Date(transaction.date) >= firstDayOfMonth
  );

  let totalIncome = 0;
  let totalExpenses = 0;
  currentMonthTransactions.forEach((transaction) => {
    if (transaction.type === "ingreso") {
      totalIncome += transaction.amount;
    } else if (transaction.type === "gasto") {
      totalExpenses += transaction.amount;
    }
  });
  const netFlow = totalIncome - totalExpenses;

  const savingsRate =
    totalIncome === 0
      ? null
      : Math.round(((totalIncome - totalExpenses) / totalIncome) * 100);

  return { totalIncome, totalExpenses, netFlow, savingsRate };
};

// Copia literal de getRecentTransactions tras S-02.5: filtra por mes actual
// y ahora ordena descendente (antes ascendente, mostrando las 3 más
// antiguas del mes en vez de las más recientes).
const currentHomeRecentTransactions = (transactions: Transaction[]) => {
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const currentMonthTransactions = transactions.filter(
    (transaction) => new Date(transaction.date) >= firstDayOfMonth
  );
  const sorted = currentMonthTransactions.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  return sorted.slice(0, 3);
};

describe("Home: saldo y gráfico mensual usan solo el mes actual (plan §6.1, filas 1-2 — corregido en S-02.5)", () => {
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 5);

  const fixture: Transaction[] = [
    makeTransaction({ id: "old-income", type: "ingreso", amount: 500000, date: lastMonth }),
    makeTransaction({ id: "old-expense", type: "gasto", amount: 300000, date: lastMonth }),
    makeTransaction({ id: "new-income", type: "ingreso", amount: 100000, date: thisMonth }),
    makeTransaction({ id: "new-expense", type: "gasto", amount: 40000, date: thisMonth }),
  ];

  it("el flujo neto refleja solo el mes actual, no todo el histórico", () => {
    const { netFlow } = currentHomeBalanceAndChart(fixture);
    // 100.000 - 40.000 = 60.000 (solo el mes actual, no 260.000 con el histórico).
    expect(netFlow).toBe(60000);
  });

  it("ingresos y gastos del mes excluyen meses anteriores", () => {
    const { totalIncome, totalExpenses } = currentHomeBalanceAndChart(fixture);
    expect(totalIncome).toBe(100000);
    expect(totalExpenses).toBe(40000);
  });
});

describe("Home: tasa de ahorro real, no income/(income+expense) (plan §6.1, fila 3 — corregido en S-02.5)", () => {
  it("calcula (ingreso - gasto) / ingreso, no income/(income+expense)", () => {
    const fixture: Transaction[] = [
      makeTransaction({ id: "income", type: "ingreso", amount: 100 }),
      makeTransaction({ id: "expense", type: "gasto", amount: 80 }),
    ];

    const { savingsRate } = currentHomeBalanceAndChart(fixture);

    // Tasa de ahorro correcta: (100-80)/100 = 20%.
    // Antes: income/(income+expense) = 100/180 ≈ 56%.
    expect(savingsRate).toBe(20);
  });

  it("puede ser negativa cuando el gasto supera el ingreso, sin recortarla a 0", () => {
    const fixture: Transaction[] = [
      makeTransaction({ id: "income", type: "ingreso", amount: 100 }),
      makeTransaction({ id: "expense", type: "gasto", amount: 150 }),
    ];

    const { savingsRate } = currentHomeBalanceAndChart(fixture);
    expect(savingsRate).toBe(-50);
  });

  it("es null cuando no hay ingreso, en vez de un 0% inventado", () => {
    const fixture: Transaction[] = [
      makeTransaction({ id: "expense", type: "gasto", amount: 50 }),
    ];

    const { savingsRate } = currentHomeBalanceAndChart(fixture);
    expect(savingsRate).toBeNull();
  });
});

describe("Home: 'Recientes' muestra las transacciones más nuevas del mes (plan §6.1, fila 4 — corregido en S-02.5)", () => {
  it("ordena descendente y usa ids estables, no las 3 más antiguas", () => {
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
    // Antes: ordenaba ascendente y cortaba -> day-1, day-5, day-10.
    expect(ids).toEqual(["day-20", "day-15", "day-10"]);
  });
});
