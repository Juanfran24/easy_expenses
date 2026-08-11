// S-00.3 — evidencia ejecutable del bug de Reportes documentado en el plan
// §6.1: "'Presupuesto del mes' muestra ingresos". Ver también la nota de
// coordinación de este mismo commit en la ficha de S-00.3: el plan cierra
// esta prueba en "S-10.1", pero el trabajo real de reemplazar la etiqueta
// por un presupuesto de verdad está descrito en la ficha de S-10.2
// (PR-10 · Bloques de reporte), que depende de que exista Budget (PR-08).
//
// A diferencia de los bugs de Home, aquí no hay una fórmula "correcta"
// alternativa que calcular todavía: el concepto "presupuesto" no existe en
// el dominio hasta PR-08. Lo que sí se puede afirmar hoy, sin inventar ese
// dominio por adelantado, es que el valor mostrado bajo la etiqueta
// "Presupuesto del mes" NUNCA debería ser, por construcción, el mismo
// número que "ingresos del mes" — y hoy lo es siempre, porque es literalmente
// la misma variable (ver src/screens/Reports/index.tsx, currentMonthStats.incomeTotal
// usado en ambos lugares).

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

// Copia literal de currentMonthStats (src/screens/Reports/index.tsx,
// useMemo actual) sin la memoización: solo la aritmética.
const currentReportsMonthStats = (transactions: Transaction[]) => {
  const now = new Date();
  const currentMonthTransactions = transactions.filter((tx) => {
    const txDate = new Date(tx.date);
    return (
      txDate.getMonth() === now.getMonth() &&
      txDate.getFullYear() === now.getFullYear()
    );
  });

  const incomeTotal = currentMonthTransactions
    .filter((tx) => tx.type === "ingreso")
    .reduce((acc, tx) => acc + tx.amount, 0);

  return { incomeTotal };
};

// Lo que hoy se renderiza bajo la etiqueta "Presupuesto del mes"
// (src/screens/Reports/index.tsx: `currentMonthStats.incomeTotal`).
const currentReportsPresupuestoDelMes = (transactions: Transaction[]) =>
  currentReportsMonthStats(transactions).incomeTotal;

describe("bug: 'Presupuesto del mes' de Reportes muestra ingresos (plan §6.1, fila 1 de Reportes)", () => {
  test.failing(
    "el valor de 'Presupuesto del mes' no debería coincidir siempre con el total de ingresos (S-10.2)",
    () => {
      const now = new Date();
      const fixture: Transaction[] = [
        makeTransaction({
          type: "ingreso",
          amount: 2000000,
          date: new Date(now.getFullYear(), now.getMonth(), 5),
        }),
      ];

      const presupuesto = currentReportsPresupuestoDelMes(fixture);
      const { incomeTotal } = currentReportsMonthStats(fixture);

      // Un presupuesto real es un límite que el usuario define (PR-08),
      // independiente de cuánto ingresó ese mes. Hoy son la misma variable,
      // así que esta prueba falla siempre que haya algún ingreso.
      expect(presupuesto).not.toBe(incomeTotal);
    }
  );
});
