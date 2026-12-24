import { collection, doc, getDoc, waitForPendingWrites, writeBatch } from "firebase/firestore";
import { UnconfirmedWriteError } from "../documentAccess";
import { ArchivedBillReferenceError, payBillOccurrence, undoBillOccurrencePayment } from "./billPaymentsRepository";
import { getBill } from "./billsRepository";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";
import { reconcileBillOccurrenceNotifications } from "../../../features/notifications/billOccurrenceNotifications";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  getDoc: jest.fn(),
  writeBatch: jest.fn(),
  waitForPendingWrites: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
  serverTimestamp: jest.fn(() => "__serverTimestamp__"),
}));

jest.mock("./billsRepository", () => ({ getBill: jest.fn() }));
jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));
jest.mock("../../../features/notifications/billOccurrenceNotifications", () => ({
  reconcileBillOccurrenceNotifications: jest.fn(),
}));

const mockedDoc = doc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedWriteBatch = writeBatch as jest.Mock;
const mockedGetBill = getBill as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedGetAccount = getAccount as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;
const mockedReconcileNotifications = reconcileBillOccurrenceNotifications as jest.Mock;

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

const occurrenceSnapshot = (overrides: Record<string, unknown> = {}, hasPendingWrites = false) => ({
  exists: () => true,
  metadata: { hasPendingWrites },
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
  jest.mocked(waitForPendingWrites).mockReset().mockResolvedValue(undefined);
  mockedGetBill.mockReset().mockResolvedValue(billFixture());
  mockedGetSpace.mockReset();
  mockedGetAccount.mockReset();
  mockedGetSpaceCategory.mockReset();
  mockedReconcileNotifications.mockReset().mockResolvedValue(undefined);
});

const readyToPay = () => {
  mockedGetSpace.mockResolvedValue(SPACE_COP);
  mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
  mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-rent"));
  mockedDoc.mockReturnValue({ id: "tx-new" });
};
const paidSnapshot = (hasPendingWrites = false) =>
  occurrenceSnapshot({ status: "paid", linkedTransactionId: "tx-old" }, hasPendingWrites);

describe("sin confirmar", () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  it.each([
    ["pagar", () => payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" }), "paid"],
    ["deshacer", () => undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1" }), "scheduled"],
  ])("%s avisa a los 15 s y pone al día los recordatorios solo cuando llega", async (action, run, status) => {
    readyToPay();
    if (action === "pagar") mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    else mockedGetDoc.mockResolvedValueOnce(paidSnapshot()).mockResolvedValueOnce(transactionSnapshot());
    let arrive!: () => void;
    const commit = jest.fn(() => new Promise<void>((resolve) => { arrive = resolve; }));
    mockedWriteBatch.mockReturnValue({ set: jest.fn(), update: jest.fn(), commit });

    const result = run().catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    const error = await result;
    expect(error).toBeInstanceOf(UnconfirmedWriteError);
    expect(mockedReconcileNotifications).not.toHaveBeenCalled();
    arrive();
    await (error as UnconfirmedWriteError).settled;
    expect(mockedReconcileNotifications).toHaveBeenCalledWith("space-1", expect.anything(), expect.objectContaining({ status }));
  });

  it("al reintentar con el primer envío aún en cola, sigue sin darlo por hecho", async () => {
    mockedGetDoc.mockResolvedValue(paidSnapshot(true));
    jest.mocked(waitForPendingWrites).mockReturnValue(new Promise(() => {}));
    const result = payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" }).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(result).resolves.toBeInstanceOf(UnconfirmedWriteError);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });
});

describe("payBillOccurrence", () => {
  it("si el primer envío se rechazó, el reintento sí registra el pago", async () => {
    readyToPay();
    mockedGetDoc.mockResolvedValueOnce(paidSnapshot(true)).mockResolvedValueOnce(occurrenceSnapshot());
    const commit = jest.fn().mockResolvedValue(undefined);
    mockedWriteBatch.mockReturnValue({ set: jest.fn(), update: jest.fn(), commit });
    await expect(payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" })).resolves.toMatchObject({ transactionId: "tx-new" });
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false, metadata: { hasPendingWrites: false } });

    await expect(
      payBillOccurrence("space-1", "u1", { occurrenceId: "occ-missing" })
    ).rejects.toThrow("Ocurrencia no encontrada: occ-missing");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("si la cuota ya está pagada devuelve ese gasto, sin crear otro", async () => {
    mockedGetDoc.mockResolvedValue(paidSnapshot());

    await expect(payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" })).resolves.toEqual({
      occurrenceId: "occ-1", transactionId: "tx-old",
    });
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza pagar una ocurrencia omitida (skipped es terminal)", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot({ status: "skipped" }));

    await expect(payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" })).rejects.toThrow(
      /No se puede cambiar el estado/
    );
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("marca como repetido el gasto de un pago que se repite", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetBill.mockResolvedValue(billFixture({ recurrence: { frequency: "monthly", interval: 1, startsAt: new Date() } }));
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-rent"));
    mockedDoc.mockReturnValue({ id: "tx-new" });
    const set = jest.fn();
    mockedWriteBatch.mockReturnValue({ set, update: jest.fn(), commit: jest.fn().mockResolvedValue(undefined) });
    await payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" });
    expect(set.mock.calls[0][1]).toMatchObject({ costNature: "fixed", billOccurrenceId: "occ-1" });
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
      createdAt: expect.any(Date),
      updatedAt: "__serverTimestamp__",
      schemaVersion: 2,
    });

    expect(transactionPayload).not.toHaveProperty("costNature");

    expect(batchUpdate).toHaveBeenCalledTimes(1);
    const [, occurrencePayload] = batchUpdate.mock.calls[0];
    expect(occurrencePayload).toMatchObject({
      status: "paid",
      paidFromAccountId: "acc-1",
      linkedTransactionId: "tx-new",
    });

    expect(batchCommit).toHaveBeenCalledTimes(1);
    expect(mockedReconcileNotifications).toHaveBeenCalledWith(
      "space-1",
      expect.objectContaining({ id: "bill-1" }),
      expect.objectContaining({
        id: "occ-1",
        status: "paid",
        paidFromAccountId: "acc-1",
        linkedTransactionId: "tx-new",
      })
    );
  });

  it("devuelve el pago confirmado aunque falle la cancelación de la notificación", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-rent"));
    mockedDoc.mockReturnValue({ id: "tx-new" });
    mockedWriteBatch.mockReturnValue({
      set: jest.fn(),
      update: jest.fn(),
      commit: jest.fn().mockResolvedValue(undefined),
    });
    mockedReconcileNotifications.mockRejectedValue(new Error("native failure"));
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" })
    ).resolves.toEqual({ occurrenceId: "occ-1", transactionId: "tx-new" });
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudo cancelar la notificación de la obligación pagada:",
      expect.any(Error)
    );
    consoleErrorSpy.mockRestore();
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

  it.each([
    ["cuenta", { name: "Nequi", archivedAt: new Date("2026-01-01") }, {}, "La cuenta Nequi está archivada. Edita el pago y elige otra."],
    ["categoría", {}, { name: "Vivienda", archivedAt: new Date("2026-01-01") }, "La categoría Vivienda está archivada. Edita el pago y elige otra."],
  ])("con la %s archivada dice qué cambiar, sin comprometer el batch", async (_, account, category, message) => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue({ ...activeAccount("acc-1"), ...account });
    mockedGetSpaceCategory.mockResolvedValue({ ...expenseCategory("cat-rent"), ...category });

    const error = await payBillOccurrence("space-1", "u1", { occurrenceId: "occ-1" }).catch((reason) => reason);

    expect(error).toBeInstanceOf(ArchivedBillReferenceError);
    expect(error.message).toBe(message);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });
});

describe("undoBillOccurrencePayment", () => {
  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false, metadata: { hasPendingWrites: false } });

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-missing" })
    ).rejects.toThrow("Ocurrencia no encontrada: occ-missing");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("si el pago ya estaba deshecho no escribe nada más", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1", transactionId: "tx-1" })
    ).resolves.toEqual({ occurrenceId: "occ-1", transactionId: "tx-1" });
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza deshacer una ocurrencia pagada sin transacción vinculada", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot({ status: "paid" }));

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow(/no tiene una transacción vinculada/);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("no anula otro gasto si el pago se deshizo y se volvió a pagar mientras tanto", async () => {
    mockedGetDoc
      .mockResolvedValueOnce(occurrenceSnapshot({ status: "paid", linkedTransactionId: "tx-2" }))
      .mockResolvedValueOnce(transactionSnapshot());

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1", transactionId: "tx-1" })
    ).rejects.toThrow(/ya no está vinculada/);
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
    expect(transactionPayload).toEqual({ status: "void", updatedBy: "u1", updatedAt: "__serverTimestamp__" });

    const [, occurrencePayload] = batchUpdate.mock.calls[1];
    expect(occurrencePayload.status).toBe("scheduled");
    expect(occurrencePayload.paidAt).toBe("__deleteField__");
    expect(occurrencePayload.paidFromAccountId).toBe("__deleteField__");
    expect(occurrencePayload.linkedTransactionId).toBe("__deleteField__");

    expect(batchCommit).toHaveBeenCalledTimes(1);
    expect(mockedReconcileNotifications).toHaveBeenCalledWith(
      "space-1",
      expect.objectContaining({ id: "bill-1" }),
      expect.objectContaining({
        id: "occ-1",
        status: "scheduled",
        paidAt: null,
        paidFromAccountId: null,
        linkedTransactionId: null,
      })
    );
  });

  it("devuelve el deshacer confirmado aunque falle la reprogramación de la notificación", async () => {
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
    mockedWriteBatch.mockReturnValue({
      update: jest.fn(),
      commit: jest.fn().mockResolvedValue(undefined),
    });
    mockedReconcileNotifications.mockRejectedValue(new Error("native failure"));
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      undoBillOccurrencePayment("space-1", "u1", { occurrenceId: "occ-1" })
    ).resolves.toEqual({ occurrenceId: "occ-1", transactionId: "tx-1" });
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudo reprogramar la notificación de la obligación:",
      expect.any(Error)
    );
    consoleErrorSpy.mockRestore();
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
