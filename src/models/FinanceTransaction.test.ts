import {
  deserializeFinanceTransaction,
  FinanceTransaction,
  serializeFinanceTransaction,
} from "./FinanceTransaction";

const baseTransaction: FinanceTransaction = {
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 25_000,
  currency: "COP",
  occurredAt: new Date("2026-02-10T15:00:00.000Z"),
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-02-10T15:00:00.000Z"),
  updatedAt: new Date("2026-02-10T15:00:00.000Z"),
  schemaVersion: 2,
};

describe("serializeFinanceTransaction", () => {
  it("convierte occurredAt/createdAt/updatedAt a string ISO preservando el instante", () => {
    const result = serializeFinanceTransaction(baseTransaction);

    expect(result.occurredAt).toBe(baseTransaction.occurredAt.toISOString());
    expect(result.createdAt).toBe(baseTransaction.createdAt.toISOString());
    expect(result.updatedAt).toBe(baseTransaction.updatedAt.toISOString());
  });

  it("convierte migratedAt cuando está presente", () => {
    const tx: FinanceTransaction = {
      ...baseTransaction,
      migratedAt: new Date("2026-08-13T00:00:00.000Z"),
    };

    expect(serializeFinanceTransaction(tx).migratedAt).toBe(tx.migratedAt!.toISOString());
  });

  it("deja migratedAt sin definir si no viene en el original", () => {
    expect(serializeFinanceTransaction(baseTransaction).migratedAt).toBeUndefined();
  });

  it("conserva el resto de campos sin transformar", () => {
    const result = serializeFinanceTransaction(baseTransaction);

    expect(result.id).toBe(baseTransaction.id);
    expect(result.type).toBe(baseTransaction.type);
    expect(result.amountMinor).toBe(baseTransaction.amountMinor);
    expect(result.accountId).toBe(baseTransaction.accountId);
    expect(result.categoryId).toBe(baseTransaction.categoryId);
  });
});

describe("deserializeFinanceTransaction", () => {
  it("es el inverso exacto de serializeFinanceTransaction para las fechas", () => {
    const roundTripped = deserializeFinanceTransaction(serializeFinanceTransaction(baseTransaction));

    expect(roundTripped.occurredAt).toEqual(baseTransaction.occurredAt);
    expect(roundTripped.createdAt).toEqual(baseTransaction.createdAt);
    expect(roundTripped.updatedAt).toEqual(baseTransaction.updatedAt);
  });

  it("convierte migratedAt cuando está presente", () => {
    const tx: FinanceTransaction = { ...baseTransaction, migratedAt: new Date("2026-08-13") };
    const result = deserializeFinanceTransaction(serializeFinanceTransaction(tx));

    expect(result.migratedAt).toEqual(tx.migratedAt);
  });

  it("deja migratedAt sin definir si no viene en el original", () => {
    const result = deserializeFinanceTransaction(serializeFinanceTransaction(baseTransaction));
    expect(result.migratedAt).toBeUndefined();
  });

  it("conserva el resto de campos sin transformar", () => {
    const result = deserializeFinanceTransaction(serializeFinanceTransaction(baseTransaction));

    expect(result.id).toBe(baseTransaction.id);
    expect(result.status).toBe(baseTransaction.status);
    expect(result.accountId).toBe(baseTransaction.accountId);
    expect(result.categoryId).toBe(baseTransaction.categoryId);
  });
});
