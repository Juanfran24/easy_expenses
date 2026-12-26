import { DocumentData, QueryDocumentSnapshot, SnapshotOptions, Timestamp } from "firebase/firestore";
import { financeTransactionFromFirestore } from "./financeTransaction";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("financeTransactionFromFirestore", () => {
  it("mapea un ingreso válido, convirtiendo Timestamp a Date", () => {
    const occurredAt = Timestamp.fromDate(new Date("2026-08-01T12:00:00.000Z"));
    const snapshot = fakeSnapshot("tx-1", {
      type: "income",
      status: "posted",
      amountMinor: 50_000,
      currency: "COP",
      occurredAt,
      accountId: "acc-1",
      categoryId: "cat-1",
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: occurredAt,
      updatedAt: occurredAt,
      schemaVersion: 2,
    });

    const tx = financeTransactionFromFirestore(snapshot);

    expect(tx).toEqual({
      id: "tx-1",
      type: "income",
      status: "posted",
      amountMinor: 50_000,
      currency: "COP",
      occurredAt: new Date("2026-08-01T12:00:00.000Z"),
      accountId: "acc-1",
      categoryId: "cat-1",
      migratedAt: undefined,
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: new Date("2026-08-01T12:00:00.000Z"),
      updatedAt: new Date("2026-08-01T12:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("mapea una transferencia con sourceAccountId/destinationAccountId y sin accountId/categoryId", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("tx-2", {
      type: "transfer",
      status: "posted",
      amountMinor: 15_000,
      currency: "COP",
      occurredAt: now,
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const tx = financeTransactionFromFirestore(snapshot);

    expect(tx.accountId).toBeUndefined();
    expect(tx.categoryId).toBeUndefined();
    expect(tx.sourceAccountId).toBe("acc-origin");
    expect(tx.destinationAccountId).toBe("acc-dest");
  });

  it("mapea los campos aditivos de migración (legacyId/migratedAt/paymentMethod, ADR-0009)", () => {
    const now = new Date();
    const migratedAt = Timestamp.fromDate(new Date("2026-08-13T00:00:00.000Z"));
    const snapshot = fakeSnapshot("tx-3", {
      type: "expense",
      status: "posted",
      amountMinor: 20_000,
      currency: "COP",
      occurredAt: now,
      accountId: "unassigned",
      categoryId: "cat-1",
      legacyId: "legacy-tx-1",
      migratedAt,
      paymentMethod: "cash",
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const tx = financeTransactionFromFirestore(snapshot);

    expect(tx.legacyId).toBe("legacy-tx-1");
    expect(tx.migratedAt).toEqual(new Date("2026-08-13T00:00:00.000Z"));
    expect(tx.paymentMethod).toBe("cash");
  });

  it("rechaza un amountMinor no entero (invariante de monto, §9.1)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("tx-bad", {
      type: "income",
      status: "posted",
      amountMinor: 10.5,
      currency: "COP",
      occurredAt: now,
      accountId: "acc-1",
      categoryId: "cat-1",
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => financeTransactionFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un amountMinor cero o negativo", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("tx-bad-2", {
      type: "income",
      status: "posted",
      amountMinor: 0,
      currency: "COP",
      occurredAt: now,
      accountId: "acc-1",
      categoryId: "cat-1",
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => financeTransactionFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un type fuera de income/expense/transfer", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("tx-bad-3", {
      type: "ingreso",
      status: "posted",
      amountMinor: 10_000,
      currency: "COP",
      occurredAt: now,
      accountId: "acc-1",
      categoryId: "cat-1",
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => financeTransactionFromFirestore(snapshot)).toThrow();
  });

  // El SDK devuelve null en una hora del servidor pendiente, salvo que se pida la estimación.
  it("con la escritura pendiente usa la hora estimada, pero rechaza un updatedAt nulo ya guardado", () => {
    const now = new Date();
    const data = {
      type: "income", status: "posted", amountMinor: 10_000, currency: "COP", occurredAt: now,
      accountId: "acc-1", categoryId: "cat-1", createdBy: "u1", updatedBy: "u1", createdAt: now, updatedAt: null, schemaVersion: 2,
    };
    const pending = {
      id: "tx-pending",
      data: (options?: SnapshotOptions) => ({ ...data, updatedAt: options?.serverTimestamps === "estimate" ? now : null }),
    } as unknown as QueryDocumentSnapshot<DocumentData>;

    expect(financeTransactionFromFirestore(pending).updatedAt).toBe(now);
    expect(() => financeTransactionFromFirestore(fakeSnapshot("tx-null", data))).toThrow("toDate");
  });

  it("rechaza un documento sin createdAt/updatedAt/occurredAt", () => {
    const snapshot = fakeSnapshot("tx-bad-4", {
      type: "income",
      status: "posted",
      amountMinor: 10_000,
      currency: "COP",
      accountId: "acc-1",
      categoryId: "cat-1",
      createdBy: "u1",
      updatedBy: "u1",
      schemaVersion: 2,
    });

    expect(() => financeTransactionFromFirestore(snapshot)).toThrow();
  });
});
