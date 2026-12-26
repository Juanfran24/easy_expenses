import { Account } from "../../models/Account";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import {
  accountsToShow,
  calculateAccountBalance,
  calculateSpaceBalance,
  transactionsForAccount,
} from "./balanceSelector";

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-1",
  name: "Nequi",
  type: "wallet",
  currency: "COP",
  openingBalanceMinor: 100_000,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "income",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: new Date("2026-08-01"),
  accountId: "acc-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

describe("accountsToShow", () => {
  const own = makeAccount();
  const automatic = makeAccount({ id: "unassigned", name: "Sin asignar", openingBalanceMinor: 0 });

  it("oculta solo la cuenta automática sin saldo ni movimientos", () => {
    const empty = makeAccount({ id: "acc-2", openingBalanceMinor: 0 });
    expect(accountsToShow([automatic, own, empty], [makeTransaction()])).toEqual([own, empty]);
  });

  it.each([
    ["un movimiento", automatic, [makeTransaction({ accountId: "unassigned" })]],
    ["una transferencia", automatic, [makeTransaction({ type: "transfer", accountId: undefined, sourceAccountId: "unassigned" })]],
    ["saldo inicial", { ...automatic, openingBalanceMinor: 5_000 }, []],
  ])("la muestra si tiene %s", (_reason, account, transactions) => {
    expect(accountsToShow([account, own], transactions)).toEqual([account, own]);
  });
});

describe("calculateAccountBalance", () => {
  it("sin transacciones, el balance es el saldo inicial", () => {
    expect(calculateAccountBalance(makeAccount({ openingBalanceMinor: 50_000 }), [])).toBe(
      50_000
    );
  });

  it("un ingreso publicado suma al saldo inicial", () => {
    const account = makeAccount({ openingBalanceMinor: 50_000 });
    const tx = makeTransaction({ type: "income", amountMinor: 20_000 });

    expect(calculateAccountBalance(account, [tx])).toBe(70_000);
  });

  it("un gasto publicado resta del saldo inicial", () => {
    const account = makeAccount({ openingBalanceMinor: 50_000 });
    const tx = makeTransaction({ type: "expense", amountMinor: 20_000 });

    expect(calculateAccountBalance(account, [tx])).toBe(30_000);
  });

  it("una transferencia publicada resta de la cuenta origen y suma en la destino", () => {
    const origin = makeAccount({ id: "acc-origin", openingBalanceMinor: 50_000 });
    const destination = makeAccount({ id: "acc-dest", openingBalanceMinor: 10_000 });
    const tx = makeTransaction({
      type: "transfer",
      amountMinor: 15_000,
      accountId: undefined,
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });

    expect(calculateAccountBalance(origin, [tx])).toBe(35_000);
    expect(calculateAccountBalance(destination, [tx])).toBe(25_000);
  });

  it("una transacción anulada (void) no altera el balance", () => {
    const account = makeAccount({ openingBalanceMinor: 50_000 });
    const tx = makeTransaction({ type: "expense", amountMinor: 20_000, status: "void" });

    expect(calculateAccountBalance(account, [tx])).toBe(50_000);
  });

  it("una transacción pendiente no altera el balance", () => {
    const account = makeAccount({ openingBalanceMinor: 50_000 });
    const tx = makeTransaction({ type: "income", amountMinor: 20_000, status: "pending" });

    expect(calculateAccountBalance(account, [tx])).toBe(50_000);
  });

  it("no suma transacciones de otra moneda a la cuenta", () => {
    const account = makeAccount({ openingBalanceMinor: 50_000, currency: "COP" });
    const tx = makeTransaction({ type: "income", amountMinor: 20_000, currency: "USD" });

    expect(calculateAccountBalance(account, [tx])).toBe(50_000);
  });

  it("ignora transacciones de otras cuentas", () => {
    const account = makeAccount({ id: "acc-1", openingBalanceMinor: 50_000 });
    const tx = makeTransaction({ type: "income", amountMinor: 20_000, accountId: "acc-2" });

    expect(calculateAccountBalance(account, [tx])).toBe(50_000);
  });
});

describe("calculateSpaceBalance", () => {
  it("suma el balance de las cuentas incluidas en el total", () => {
    const accounts = [
      makeAccount({ id: "acc-1", openingBalanceMinor: 50_000 }),
      makeAccount({ id: "acc-2", openingBalanceMinor: 30_000 }),
    ];

    expect(calculateSpaceBalance(accounts, [])).toBe(80_000);
  });

  it("excluye cuentas archivadas y cuentas fuera del total", () => {
    const accounts = [
      makeAccount({ id: "acc-1", openingBalanceMinor: 50_000 }),
      makeAccount({ id: "acc-archived", openingBalanceMinor: 30_000, archivedAt: new Date() }),
      makeAccount({ id: "acc-excluded", openingBalanceMinor: 999_999, includeInTotal: false }),
    ];

    expect(calculateSpaceBalance(accounts, [])).toBe(50_000);
  });

  it("una transferencia entre cuentas del espacio no cambia el total", () => {
    const accounts = [
      makeAccount({ id: "acc-origin", openingBalanceMinor: 50_000 }),
      makeAccount({ id: "acc-dest", openingBalanceMinor: 10_000 }),
    ];
    const tx = makeTransaction({
      type: "transfer",
      amountMinor: 15_000,
      accountId: undefined,
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });

    expect(calculateSpaceBalance(accounts, [tx])).toBe(60_000);
  });
});

describe("transactionsForAccount", () => {
  it("incluye ingresos y gastos de la cuenta, en orden descendente por fecha", () => {
    const older = makeTransaction({ id: "tx-older", occurredAt: new Date("2026-08-01") });
    const newer = makeTransaction({ id: "tx-newer", occurredAt: new Date("2026-08-10") });

    expect(transactionsForAccount([older, newer], "acc-1").map((tx) => tx.id)).toEqual([
      "tx-newer",
      "tx-older",
    ]);
  });

  it("incluye transferencias donde la cuenta es origen o destino", () => {
    const asOrigin = makeTransaction({
      id: "tx-origin",
      type: "transfer",
      accountId: undefined,
      sourceAccountId: "acc-1",
      destinationAccountId: "acc-2",
    });
    const asDestination = makeTransaction({
      id: "tx-dest",
      type: "transfer",
      accountId: undefined,
      sourceAccountId: "acc-2",
      destinationAccountId: "acc-1",
      occurredAt: new Date("2026-08-05"),
    });

    const result = transactionsForAccount([asOrigin, asDestination], "acc-1");
    expect(result.map((tx) => tx.id)).toEqual(["tx-dest", "tx-origin"]);
  });

  it("no incluye transacciones ajenas a la cuenta", () => {
    const other = makeTransaction({ id: "tx-other", accountId: "acc-2" });

    expect(transactionsForAccount([other], "acc-1")).toEqual([]);
  });
});
