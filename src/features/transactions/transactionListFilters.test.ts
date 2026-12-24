import { FinanceTransaction } from "../../models/FinanceTransaction";
import {
  filterTransactionsBySearch,
  filterTransactionsList,
  matchesTransactionSearch,
} from "./transactionListFilters";

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: new Date("2026-08-01"),
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

describe("matchesTransactionSearch", () => {
  it("con texto vacío siempre coincide", () => {
    expect(matchesTransactionSearch(makeTransaction(), "")).toBe(true);
    expect(matchesTransactionSearch(makeTransaction(), "   ")).toBe(true);
  });

  it("compara sin distinguir mayúsculas/minúsculas contra payee", () => {
    const tx = makeTransaction({ payee: "Éxito Centro" });
    expect(matchesTransactionSearch(tx, "éxito")).toBe(true);
    expect(matchesTransactionSearch(tx, "EXITO")).toBe(false); // sin normalizar acentos, a propósito: sin infra de búsqueda difusa
  });

  it("compara contra nota, cuenta y categoría", () => {
    const tx = makeTransaction({ note: "Compra mensual" });
    expect(matchesTransactionSearch(tx, "mensual")).toBe(true);
    expect(matchesTransactionSearch(tx, "nequi", "Nequi", undefined)).toBe(true);
    expect(matchesTransactionSearch(tx, "mercado", undefined, "Mercado")).toBe(true);
  });

  it("no coincide si ningún campo contiene el texto", () => {
    const tx = makeTransaction({ payee: "Éxito", note: "Compra" });
    expect(matchesTransactionSearch(tx, "salario", "Nequi", "Mercado")).toBe(false);
  });
});

describe("filterTransactionsBySearch", () => {
  it("sin texto de búsqueda devuelve la misma lista sin filtrar", () => {
    const transactions = [makeTransaction({ id: "tx-1" }), makeTransaction({ id: "tx-2" })];
    expect(filterTransactionsBySearch(transactions, "", {}, {})).toBe(transactions);
  });

  it("filtra usando los mapas de nombre de cuenta/categoría", () => {
    const transactions = [
      makeTransaction({ id: "tx-1", accountId: "acc-1", categoryId: "cat-1" }),
      makeTransaction({ id: "tx-2", accountId: "acc-2", categoryId: "cat-2" }),
    ];
    const accountNameById = { "acc-1": "Nequi", "acc-2": "Bancolombia" };
    const categoryNameById = { "cat-1": "Mercado", "cat-2": "Salario" };

    const result = filterTransactionsBySearch(transactions, "bancolombia", accountNameById, categoryNameById);

    expect(result.map((t) => t.id)).toEqual(["tx-2"]);
  });

  // Cierre S-05.6: "prueba con un dataset grande de fixtures sin
  // degradación perceptible". `filterTransactionsBySearch` es el trabajo
  // que la pantalla repite en cada tecla de búsqueda (memoizado con
  // `useMemo`, no en cada render) — un solo recorrido O(n), no anidado con
  // el número de cuentas/categorías, así que 5000 transacciones no deberían
  // tardar más que un puñado de milisegundos ni bloquear el hilo principal.
  it("filtra 5000 transacciones en un solo recorrido sin degradación perceptible", () => {
    const accountNameById: Record<string, string> = {};
    const categoryNameById: Record<string, string> = {};
    for (let i = 0; i < 50; i++) {
      accountNameById[`acc-${i}`] = `Cuenta ${i}`;
      categoryNameById[`cat-${i}`] = `Categoría ${i}`;
    }

    const transactions = Array.from({ length: 5000 }, (_, i) =>
      makeTransaction({
        id: `tx-${i}`,
        accountId: `acc-${i % 50}`,
        categoryId: `cat-${i % 50}`,
        payee: i === 4321 ? "Comercio único" : `Comercio genérico ${i}`,
      })
    );

    const start = Date.now();
    const result = filterTransactionsBySearch(transactions, "único", accountNameById, categoryNameById);
    const elapsedMs = Date.now() - start;

    expect(result.map((t) => t.id)).toEqual(["tx-4321"]);
    expect(elapsedMs).toBeLessThan(500);
  });
});

describe("filterTransactionsList", () => {
  const baseFilters = {
    searchText: "",
    type: "all" as const,
    status: "all" as const,
    accountNameById: {},
    categoryNameById: {},
  };

  it("sin filtros activos devuelve todas las transacciones", () => {
    const transactions = [
      makeTransaction({ id: "tx-1", type: "income" }),
      makeTransaction({ id: "tx-2", type: "expense" }),
    ];
    expect(filterTransactionsList(transactions, baseFilters).map((t) => t.id)).toEqual([
      "tx-1",
      "tx-2",
    ]);
  });

  it("filtra por segmento de tipo (Ingresos/Gastos/Transferencias)", () => {
    const transactions = [
      makeTransaction({ id: "tx-income", type: "income" }),
      makeTransaction({ id: "tx-expense", type: "expense" }),
      makeTransaction({ id: "tx-transfer", type: "transfer" }),
    ];
    expect(
      filterTransactionsList(transactions, { ...baseFilters, type: "transfer" }).map((t) => t.id)
    ).toEqual(["tx-transfer"]);
  });

  it("filtra por estado (chip 'estado')", () => {
    const transactions = [
      makeTransaction({ id: "tx-posted", status: "posted" }),
      makeTransaction({ id: "tx-void", status: "void" }),
    ];
    expect(
      filterTransactionsList(transactions, { ...baseFilters, status: "void" }).map((t) => t.id)
    ).toEqual(["tx-void"]);
  });

  it("separa los gastos que se repiten del día a día, sin mezclar ingresos", () => {
    const transactions = [
      makeTransaction({ id: "tx-variable", costNature: "variable" }),
      makeTransaction({ id: "tx-fixed", costNature: "fixed" }),
      makeTransaction({ id: "tx-unmarked", costNature: undefined }),
      makeTransaction({ id: "tx-income", type: "income", costNature: undefined }),
    ];
    expect(
      filterTransactionsList(transactions, {
        ...baseFilters,
        costNature: "variable",
      }).map((transaction) => transaction.id)
    ).toEqual(["tx-variable", "tx-unmarked"]);
    expect(filterTransactionsList(transactions, { ...baseFilters, costNature: "fixed" }).map(({ id }) => id)).toEqual(["tx-fixed"]);
  });

  it("combina tipo, estado y búsqueda en un solo recorrido", () => {
    const transactions = [
      makeTransaction({ id: "tx-1", type: "expense", status: "posted", payee: "Éxito" }),
      makeTransaction({ id: "tx-2", type: "expense", status: "void", payee: "Éxito" }),
      makeTransaction({ id: "tx-3", type: "income", status: "posted", payee: "Éxito" }),
    ];
    const result = filterTransactionsList(transactions, {
      ...baseFilters,
      type: "expense",
      status: "posted",
      searchText: "éxito",
    });
    expect(result.map((t) => t.id)).toEqual(["tx-1"]);
  });
});
