import { serializeTransaction, Transaction } from "./Transaction";

const baseTransaction: Transaction = {
  id: "tx-1",
  name: "Almuerzo",
  amount: 25000,
  date: new Date("2026-02-10T15:00:00.000Z"),
  category: "cat-1",
  type: "gasto",
  paymentMethod: "cash",
};

describe("serializeTransaction", () => {
  it("convierte date a string ISO preservando el instante", () => {
    const result = serializeTransaction(baseTransaction);

    expect(result.date).toBe(baseTransaction.date.toISOString());
  });

  it("convierte createdAt, updatedAt y endDate cuando son Date", () => {
    const tx: Transaction = {
      ...baseTransaction,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      endDate: new Date("2026-06-01T00:00:00.000Z"),
    };

    const result = serializeTransaction(tx);

    expect(result.createdAt).toBe(tx.createdAt!.toISOString());
    expect(result.updatedAt).toBe(tx.updatedAt!.toISOString());
    expect(result.endDate).toBe(tx.endDate!.toISOString());
  });

  it("deja createdAt, updatedAt y endDate sin definir si no vienen en el original", () => {
    const result = serializeTransaction(baseTransaction);

    expect(result.createdAt).toBeUndefined();
    expect(result.updatedAt).toBeUndefined();
    expect(result.endDate).toBeUndefined();
  });

  it("preserva endDate null explícito en vez de convertirlo", () => {
    const tx: Transaction = { ...baseTransaction, endDate: null };

    expect(serializeTransaction(tx).endDate).toBeNull();
  });

  it("conserva el resto de campos sin transformar", () => {
    const result = serializeTransaction(baseTransaction);

    expect(result.id).toBe(baseTransaction.id);
    expect(result.name).toBe(baseTransaction.name);
    expect(result.amount).toBe(baseTransaction.amount);
    expect(result.type).toBe(baseTransaction.type);
    expect(result.category).toBe(baseTransaction.category);
  });
});
