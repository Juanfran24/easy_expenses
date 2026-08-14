import { collection, doc, getDoc, writeBatch } from "firebase/firestore";
import { payBillOccurrence, undoBillOccurrencePayment } from "./billPaymentsRepository";
import { getBill } from "./billsRepository";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  getDoc: jest.fn(),
  writeBatch: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
}));

jest.mock("./billsRepository", () => ({ getBill: jest.fn() }));
jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));

const mockedDoc = doc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedWriteBatch = writeBatch as jest.Mock;
const mockedGetBill = getBill as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedGetAccount = getAccount as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;

const SPACE_COP = { id: "space-1", baseCurrency: "COP" };
const activeAccount = (id: string) => ({ id, currency: "COP", archivedAt: null });
const expenseCategory = (id: string) => ({ id, type: "expense", archivedAt: null });

const billFixture = (overrides: Record<string, unknown> = {}) => ({
  id: "bill-1",
  name: "Arriendo",
  defaultAmountMinor: 800_000,
  currency: "COP",
  categoryId: "cat-rent",
  defaultAccountId: "acc-1",
  recurrence: null,
  reminderOffsetsDays: [],
  timezone: "America/Bogota",
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const occurrenceSnapshot = (overrides: Record<string, unknown> = {}) => ({
  exists: () => true,
  id: "occ-1",
  data: () => ({
    billId: "bill-1",
    dueAt: new Date("2026-08-20"),
    amountMinor: 800_000,
    status: "scheduled",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    schemaVersion: 2,
    ...overrides,
  }),
});

const transactionSnapshot = (overrides: Record<string, unknown> = {}) => ({
  exists: () => true,
  id: "tx-1",
  data: () => ({
    type: "expense",
    status: "posted",
    amountMinor: 800_000,
    currency: "COP",
    occurredAt: new Date("2026-08-15"),
    accountId: "acc-1",
    categoryId: "cat-rent",
    billOccurrenceId: "occ-1",
    createdBy: "u1",
    updatedBy: "u1",
    createdAt: new Date("2026-08-15"),
    updatedAt: new Date("2026-08-15"),
    schemaVersion: 2,
    ...overrides,
  }),
});

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  mockedDoc.mockReset().mockReturnValue({ __type: "doc" });
  mockedGetDoc.mockReset();
  mockedWriteBatch.mockReset();
  mockedGetBill.mockReset();
  mockedGetSpace.mockReset();
  mockedGetAccount.mockReset();
  mockedGetSpaceCategory.mockReset();
});

describe("payBillOccurrence", () => {
  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(
      payBillOccurrence("space-1", "u1", { occurrenceId: "occ-missing" })
    ).rejects.toThrow("Ocurrencia no encontrada: occ-missing");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza pagar una ocurrencia que ya tiene transacción vinculada (vínculo único)", async () => {
    mockedGetDoc.mockResolvedValue(
      occurrenceSnapshot({ status: "paid", linkedTransactionId: "tx-old" })
    );

    await expect(payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" })).rejects.toThrow(
      /ya tiene una transacción vinculada/
    );
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza pagar una ocurrencia omitida (skipped es terminal)", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot({ status: "skipped" }));

    await expect(payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" })).rejects.toThrow(
      /No se puede cambiar el estado/
    );
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("crea la transacción de gasto y actualiza la ocurrencia en un solo batch, usando la cuenta prevista del Bill", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetBill.mockResolvedValue(billFixture());
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-rent"));
    mockedDoc.mockReturnValue({ id: "tx-new" });
    const batchSet = jest.fn();
    const batchUpdate = jest.fn();
    const batchCommit = jest.fn().mockResolvedValue(undefined);
    mockedWriteBatch.mockReturnValue({ set: batchSet, update: batchUpdate, commit: batchCommit });

    const result = await payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" });

    expect(result).toEqual({ occurrenceId: "occ-1", transactionId: "tx-new" });
    expect(mockedGetAccount).toHaveBeenCalledWith("space-1", "acc-1");

    expect(batchSet).toHaveBeenCalledTimes(1);
    const [, transactionPayload] = batchSet.mock.calls[0];
    expect(transactionPayload).toMatchObject({
      type: "expense",
      status: "posted",
      amountMinor: 800_000,
      currency: "COP",
      accountId: "acc-1",
      categoryId: "cat-rent",
      payee: "Arriendo",
      billOccurrenceId: "occ-1",
      createdBy: "u1",
      updatedBy: "u1",
      schemaVersion: 2,
    });

    expect(batchUpdate).toHaveBeenCalledTimes(1);
    const [, occurrencePayload] = batchUpdate.mock.calls[0];
    expect(occurrencePayload).toMatchObject({
      status: "paid",
      paidFromAccountId: "acc-1",
      linkedTransactionId: "tx-new",
    });

    expect(batchCommit).toHaveBeenCalledTimes(1);
  });

  it('sin cuenta prevista en el Bill, paga desde la cuenta "Sin asignar"', async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetBill.mockResolvedValue(billFixture({ defaultAccountId: null }));
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("unassigned"));
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-rent"));
    mockedDoc.mockReturnValue({ id: "tx-new" });
    mockedWriteBatch.mockReturnValue({
      set: jest.fn(),
      update: jest.fn(),
      commit: jest.fn().mockResolvedValue(undefined),
    });

    await payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" });

    expect(mockedGetAccount).toHaveBeenCalledWith("space-1", "unassigned");
  });

  it("rechaza si la cuenta prevista está archivada, sin comprometer el batch", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetBill.mockResolvedValue(billFixture());
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue({
      id: "acc-1",
      currency: "COP",
      archivedAt: new Date("2026-01-01"),
    });
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-rent"));

    await expect(payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" })).rejects.toThrow(
      /archivada/
    );
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });
});

describe("undoBillOccurrencePayment", () => {
  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-missing" })
    ).rejects.toThrow("Ocurrencia no encontrada: occ-missing");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza deshacer una ocurrencia sin transacción vinculada", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot({ status: "scheduled" }));

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow(/no tiene una transacción vinculada/);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza deshacer una ocurrencia omitida (skipped es terminal)", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot({ status: "skipped" }));

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow(/No se puede cambiar el estado/);
  });

  it("anula la transacción vinculada y devuelve la ocurrencia a scheduled en un solo batch", async () => {
    mockedGetDoc
      .mockResolvedValueOnce(
        occurrenceSnapshot({
          status: "paid",
          paidAt: new Date("2026-08-15"),
          paidFromAccountId: "acc-1",
          linkedTransactionId: "tx-1",
        })
      )
      .mockResolvedValueOnce(transactionSnapshot());
    const batchUpdate = jest.fn();
    const batchCommit = jest.fn().mockResolvedValue(undefined);
    mockedWriteBatch.mockReturnValue({ update: batchUpdate, commit: batchCommit });

    const result = await undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1" });

    expect(result).toEqual({ occurrenceId: "occ-1", transactionId: "tx-1" });
    expect(batchUpdate).toHaveBeenCalledTimes(2);

    const [, transactionPayload] = batchUpdate.mock.calls[0];
    expect(transactionPayload).toMatchObject({ status: "void", updatedBy: "u1" });

    const [, occurrencePayload] = batchUpdate.mock.calls[1];
    expect(occurrencePayload.status).toBe("scheduled");
    expect(occurrencePayload.paidAt).toBe("__deleteField__");
    expect(occurrencePayload.paidFromAccountId).toBe("__deleteField__");
    expect(occurrencePayload.linkedTransactionId).toBe("__deleteField__");

    expect(batchCommit).toHaveBeenCalledTimes(1);
  });

  it("lanza si la transacción vinculada no existe (integridad de datos)", async () => {
    mockedGetDoc
      .mockResolvedValueOnce(occurrenceSnapshot({ status: "paid", linkedTransactionId: "tx-1" }))
      .mockResolvedValueOnce({ exists: () => false });

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow("Transacción vinculada no encontrada: tx-1");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });
});
