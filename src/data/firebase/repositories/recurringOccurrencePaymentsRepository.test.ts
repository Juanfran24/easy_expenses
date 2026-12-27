import { collection, deleteField, doc, getDoc, writeBatch } from "firebase/firestore";
import {
  confirmRecurringOccurrence,
  undoRecurringOccurrenceConfirmation,
} from "./recurringOccurrencePaymentsRepository";
import { getRecurringRule } from "./recurringRulesRepository";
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
  serverTimestamp: jest.fn(() => "__serverTimestamp__"),
}));

jest.mock("./recurringRulesRepository", () => ({ getRecurringRule: jest.fn() }));
jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));

const mockedDoc = doc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedWriteBatch = writeBatch as jest.Mock;
const mockedGetRecurringRule = getRecurringRule as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedGetAccount = getAccount as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;

const SPACE_COP = { id: "space-1", baseCurrency: "COP" };
const activeAccount = (id: string) => ({ id, currency: "COP", archivedAt: null });
const category = (id: string, type: "income" | "expense" = "income") => ({
  id,
  type,
  archivedAt: null,
});

const ruleFixture = (overrides: Record<string, unknown> = {}) => ({
  id: "rule-1",
  type: "income",
  amountMinor: 2_000_000,
  currency: "COP",
  categoryId: "cat-income",
  accountId: "acc-1",
  payee: "Empresa",
  recurrence: {
    frequency: "monthly",
    interval: 1,
    startsAt: new Date("2026-01-30"),
    endsAt: null,
    count: null,
  },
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
    ruleId: "rule-1",
    occurredAt: new Date("2026-08-20"),
    amountMinor: 2_000_000,
    status: "pending",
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
    type: "income",
    status: "posted",
    amountMinor: 2_000_000,
    currency: "COP",
    occurredAt: new Date("2026-08-15"),
    accountId: "acc-1",
    categoryId: "cat-income",
    recurringOccurrenceId: "occ-1",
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
  (deleteField as jest.Mock).mockClear();
  mockedDoc.mockReset().mockReturnValue({ __type: "doc" });
  mockedGetDoc.mockReset();
  mockedWriteBatch.mockReset();
  mockedGetRecurringRule.mockReset();
  mockedGetSpace.mockReset();
  mockedGetAccount.mockReset();
  mockedGetSpaceCategory.mockReset();
});

describe("confirmRecurringOccurrence", () => {
  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(
      confirmRecurringOccurrence("space-1", "u1", { occurrenceId: "occ-missing" })
    ).rejects.toThrow("Ocurrencia recurrente no encontrada: occ-missing");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza confirmar una ocurrencia que ya tiene transacción vinculada", async () => {
    mockedGetDoc.mockResolvedValue(
      occurrenceSnapshot({ status: "confirmed", linkedTransactionId: "tx-old" })
    );

    await expect(
      confirmRecurringOccurrence("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow(/ya tiene una transacción vinculada/);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza confirmar una ocurrencia omitida", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot({ status: "skipped" }));

    await expect(
      confirmRecurringOccurrence("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow(/No se puede cambiar el estado/);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("crea la transacción del tipo de la regla y confirma la ocurrencia en un solo batch", async () => {
    const confirmedAt = new Date("2026-08-17T15:00:00.000Z");
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetRecurringRule.mockResolvedValue(ruleFixture());
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(category("cat-income"));
    mockedDoc.mockReturnValue({ id: "tx-new" });
    const batchSet = jest.fn();
    const batchUpdate = jest.fn();
    const batchCommit = jest.fn().mockResolvedValue(undefined);
    mockedWriteBatch.mockReturnValue({ set: batchSet, update: batchUpdate, commit: batchCommit });

    const result = await confirmRecurringOccurrence("space-1", "u1", {
      occurrenceId: "occ-1",
      confirmedAt,
    });

    expect(result).toEqual({ occurrenceId: "occ-1", transactionId: "tx-new" });
    expect(mockedGetAccount).toHaveBeenCalledWith("space-1", "acc-1");
    const [, transactionPayload] = batchSet.mock.calls[0];
    expect(transactionPayload).toMatchObject({
      updatedAt: "__serverTimestamp__",
      type: "income",
      status: "posted",
      amountMinor: 2_000_000,
      currency: "COP",
      occurredAt: confirmedAt,
      accountId: "acc-1",
      categoryId: "cat-income",
      payee: "Empresa",
      recurringOccurrenceId: "occ-1",
      createdBy: "u1",
      updatedBy: "u1",
      schemaVersion: 2,
    });
    const [, occurrencePayload] = batchUpdate.mock.calls[0];
    expect(occurrencePayload).toMatchObject({
      status: "confirmed",
      confirmedAt,
      linkedTransactionId: "tx-new",
    });
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });

  it("rechaza referencias incompatibles sin comprometer el batch", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot());
    mockedGetRecurringRule.mockResolvedValue(ruleFixture());
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue({
      id: "acc-1",
      currency: "COP",
      archivedAt: new Date("2026-01-01"),
    });
    mockedGetSpaceCategory.mockResolvedValue(category("cat-income"));

    await expect(
      confirmRecurringOccurrence("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow(/archivada/);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });
});

describe("undoRecurringOccurrenceConfirmation", () => {
  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(
      undoRecurringOccurrenceConfirmation("space-1", "u1", {
        occurrenceId: "occ-missing",
      })
    ).rejects.toThrow("Ocurrencia recurrente no encontrada: occ-missing");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("rechaza deshacer una ocurrencia sin transacción vinculada", async () => {
    mockedGetDoc.mockResolvedValue(occurrenceSnapshot({ status: "confirmed" }));

    await expect(
      undoRecurringOccurrenceConfirmation("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow(/no tiene una transacción vinculada/);
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("anula la transacción y devuelve la ocurrencia a pending en un solo batch", async () => {
    mockedGetDoc
      .mockResolvedValueOnce(
        occurrenceSnapshot({
          status: "confirmed",
          confirmedAt: new Date("2026-08-15"),
          linkedTransactionId: "tx-1",
        })
      )
      .mockResolvedValueOnce(transactionSnapshot());
    const batchUpdate = jest.fn();
    const batchCommit = jest.fn().mockResolvedValue(undefined);
    mockedWriteBatch.mockReturnValue({ update: batchUpdate, commit: batchCommit });

    const result = await undoRecurringOccurrenceConfirmation("space-1", "u1", {
      occurrenceId: "occ-1",
    });

    expect(result).toEqual({ occurrenceId: "occ-1", transactionId: "tx-1" });
    expect(batchUpdate).toHaveBeenCalledTimes(2);
    expect(batchUpdate.mock.calls[0][1]).toMatchObject({ status: "void", updatedAt: "__serverTimestamp__" });
    expect(batchUpdate.mock.calls[0][1]).toMatchObject({ status: "void", updatedBy: "u1" });
    const occurrencePayload = batchUpdate.mock.calls[1][1];
    expect(occurrencePayload.status).toBe("pending");
    expect(occurrencePayload.confirmedAt).toBe("__deleteField__");
    expect(occurrencePayload.linkedTransactionId).toBe("__deleteField__");
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });

  it("lanza si la transacción vinculada no existe", async () => {
    mockedGetDoc
      .mockResolvedValueOnce(
        occurrenceSnapshot({ status: "confirmed", linkedTransactionId: "tx-1" })
      )
      .mockResolvedValueOnce({ exists: () => false });

    await expect(
      undoRecurringOccurrenceConfirmation("space-1", "u1", { occurrenceId: "occ-1" })
    ).rejects.toThrow("Transacción vinculada no encontrada: tx-1");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });
});
