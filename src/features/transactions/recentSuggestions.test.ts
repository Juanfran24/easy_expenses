import { FinanceTransaction } from "../../models/FinanceTransaction";
import { findRecentSuggestion } from "./recentSuggestions";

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

describe("findRecentSuggestion", () => {
  it("devuelve accountId/categoryId de la transacción más reciente del mismo tipo (income/expense)", () => {
    const transactions = [
      makeTransaction({ id: "tx-newer", type: "expense", accountId: "acc-2", categoryId: "cat-2" }),
      makeTransaction({ id: "tx-older", type: "expense", accountId: "acc-1", categoryId: "cat-1" }),
    ];

    expect(findRecentSuggestion(transactions, "expense")).toEqual({
      accountId: "acc-2",
      categoryId: "cat-2",
    });
  });

  it("devuelve sourceAccountId/destinationAccountId para transfer, sin categoryId", () => {
    const transactions = [
      makeTransaction({
        id: "tx-transfer",
        type: "transfer",
        accountId: undefined,
        categoryId: undefined,
        sourceAccountId: "acc-origin",
        destinationAccountId: "acc-dest",
      }),
    ];

    expect(findRecentSuggestion(transactions, "transfer")).toEqual({
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });
  });

  it("ignora transacciones de otro tipo", () => {
    const transactions = [makeTransaction({ type: "income" })];

    expect(findRecentSuggestion(transactions, "expense")).toBeUndefined();
  });

  it("ignora transacciones no posted (pending/void)", () => {
    const transactions = [makeTransaction({ type: "expense", status: "void" })];

    expect(findRecentSuggestion(transactions, "expense")).toBeUndefined();
  });

  it("devuelve undefined si no hay transacciones", () => {
    expect(findRecentSuggestion([], "expense")).toBeUndefined();
  });
});
