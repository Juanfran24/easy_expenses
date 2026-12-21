import { FirebaseError } from "firebase/app";
import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  startAfter,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  createTransaction,
  ImportedExpenseValidationError,
  ImportedTransactionAlreadySavedError,
  saveImportedTransaction,
  listTransactions,
  listTransactionsPage,
  updateTransaction,
} from "./transactionsRepository";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";
import { Account } from "../../../models/Account";
import { calculateSpaceBalance } from "../../../features/accounts/balanceSelector";

jest.mock("../../../database", () => ({ database: {}, auth: { currentUser: { uid: "u1" } } }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn((_db, ...path) => ({ __type: "doc", path })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  where: jest.fn(),
  documentId: jest.fn(() => "__name__"),
  startAfter: jest.fn(),
  addDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
  runTransaction: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
}));

jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));

const mockedAddDoc = addDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;
const mockedUpdateDoc = updateDoc as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedGetAccount = getAccount as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;
const mockedWhere = where as jest.Mock;
const mockedOrderBy = orderBy as jest.Mock;
const mockedStartAfter = startAfter as jest.Mock;

const SPACE_COP = { id: "space-1", baseCurrency: "COP" };

it.each([false, true])("lee las referencias dentro de la transacción (archivada: %s)", async (archived) => {
  const now = new Date("2026-12-01");
  const common = { createdBy: "u1", schemaVersion: 2, createdAt: now, updatedAt: now };
  const documents: Record<string, object> = {
    "space-1": { ...common, ...SPACE_COP, type: "personal", ownerId: "u1", name: "Personal", timezone: "America/Bogota" },
    "acc-1": { ...common, name: "Nequi", type: "wallet", currency: "COP", openingBalanceMinor: 0,
      sortOrder: 0, includeInTotal: true, archivedAt: archived ? now : null },
    "cat-1": { ...common, name: "Mercado", color: "#37CAA0", icon: "cart", type: "expense", archivedAt: null },
  };
  let saved: object | undefined;
  const set = jest.fn((_ref, data) => { saved = data; });
  jest.mocked(runTransaction).mockImplementation(async (_database, update) => update({
    get: async ({ path }: { path: string[] }) => {
      const id = path.at(-1)!;
      const value = id === "attempt" ? saved : documents[id];
      return { id, exists: () => !!value, data: () => value };
    },
    set,
  } as never));
  const input = {
    type: "expense" as const, currency: "COP" as const, amountMinor: 48_900,
    accountId: "acc-1", categoryId: "cat-1", occurredAt: new Date("2026-12-04T18:12:00Z"), payee: "Mercado Palma",
  };
  const save = () => saveImportedTransaction("space-1", "u1", "attempt", input, () => true);
  if (archived) {
    await expect(save()).rejects.toBeInstanceOf(ImportedExpenseValidationError);
    expect(set).not.toHaveBeenCalled();
    return;
  }
  await expect(save()).resolves.toMatchObject({ id: "attempt" });
  await expect(save()).resolves.toMatchObject({ id: "attempt" });
  expect(set).toHaveBeenCalledTimes(1);
  await expect(saveImportedTransaction("space-1", "u1", "attempt", { ...input, amountMinor: 1 }, () => true))
    .rejects.toBeInstanceOf(ImportedTransactionAlreadySavedError);
  expect(set).toHaveBeenCalledTimes(1);
});

it.each(["income", "expense", "transfer"] as const)(
  "guarda %s una sola vez y valida sus referencias en la transacción",
  async (type) => {
    const now = new Date("2026-12-03T15:00:00Z");
    const common = { createdBy: "u1", schemaVersion: 2, createdAt: now, updatedAt: now };
    const account = { ...common, name: "Cuenta QA", type: "wallet", currency: "COP",
      openingBalanceMinor: 0, sortOrder: 0, includeInTotal: true, archivedAt: null };
    const documents: Record<string, object> = {
      "space-1": { ...common, ...SPACE_COP, type: "personal", ownerId: "u1", name: "Personal", timezone: "America/Bogota" },
      source: account,
      destination: account,
      category: { ...common, name: "Categoría QA", color: "#37CAA0", icon: "cart", type, archivedAt: null },
    };
    let saved: object | undefined;
    let current = true;
    const reads: string[] = [];
    const set = jest.fn((_ref, data) => { saved = data; });
    jest.mocked(runTransaction).mockImplementation(async (_database, update) => update({
      get: async ({ path }: { path: string[] }) => {
        const id = path.at(-1)!;
        reads.push(id);
        const value = id === "attempt" ? saved : documents[id];
        return { id, exists: () => !!value, data: () => value };
      },
      set,
    } as never));
    const base = { currency: "COP" as const, amountMinor: 4000, occurredAt: now };
    const input = type === "transfer"
      ? { ...base, type, sourceAccountId: "source", destinationAccountId: "destination" }
      : { ...base, type, accountId: "source", categoryId: "category" };
    const invalidInput = type === "transfer"
      ? { ...base, type, sourceAccountId: "source", destinationAccountId: "source" }
      : { ...base, type, accountId: "source", categoryId: "missing" };
    const save = (draft = input) => saveImportedTransaction("space-1", "u1", "attempt", draft, () => current);

    await expect(save(invalidInput)).rejects.toThrow();
    expect(set).not.toHaveBeenCalled();
    reads.length = 0;
    await expect(save()).resolves.toMatchObject({ id: "attempt", type });
    expect(reads).toEqual(type === "transfer"
      ? ["attempt", "space-1", "source", "destination"]
      : ["attempt", "space-1", "source", "category"]);
    if (type === "transfer") expect(saved).not.toHaveProperty("categoryId");
    await expect(save()).resolves.toMatchObject({ id: "attempt", type });
    await expect(save({ ...input, amountMinor: 5000 })).rejects.toBeInstanceOf(ImportedTransactionAlreadySavedError);
    current = false;
    await expect(save()).rejects.toThrow("Cambió la sesión o el espacio.");
    expect(set).toHaveBeenCalledTimes(1);
  },
);

const activeAccount = (id: string) => ({ id, currency: "COP", archivedAt: null });
const archivedAccount = (id: string) => ({
  id,
  currency: "COP",
  archivedAt: new Date("2026-01-01"),
});
const incomeCategory = (id: string) => ({ id, type: "income", archivedAt: null });
const expenseCategory = (id: string) => ({ id, type: "expense", archivedAt: null });

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  (doc as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedWhere.mockClear();
  mockedOrderBy.mockClear();
  mockedStartAfter.mockClear();
  mockedAddDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
  mockedUpdateDoc.mockReset();
  mockedGetSpace.mockReset();
  mockedGetAccount.mockReset();
  mockedGetSpaceCategory.mockReset();
});

describe("listTransactions", () => {
  it("mapea los documentos a FinanceTransaction[]", async () => {
    const now = new Date();
    mockedGetDocs.mockResolvedValue({
      docs: [
        {
          id: "tx-1",
          data: () => ({
            type: "income",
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
          }),
        },
      ],
    });

    const transactions = await listTransactions("space-1");

    expect(transactions).toHaveLength(1);
    expect(transactions[0].id).toBe("tx-1");
  });

  it("agrega una restricción de límite cuando se pasa limitCount (sugerencias recientes, S-05.5)", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listTransactions("space-1");
    const callWithoutLimit = (query as jest.Mock).mock.calls[0];

    await listTransactions("space-1", 20);
    const callWithLimit = (query as jest.Mock).mock.calls[1];

    expect(callWithLimit.length).toBeGreaterThan(callWithoutLimit.length);
  });
});

describe("listTransactionsPage", () => {
  const makeDocSnap = (id: string, value: Date | Timestamp) => {
    const occurredAt = value instanceof Date ? Timestamp.fromDate(value) : value;
    return {
      id,
      get: jest.fn((field: string) => field === "occurredAt" ? occurredAt : undefined),
      data: () => ({
        type: "expense",
        status: "posted",
        amountMinor: 10_000,
        currency: "COP",
        occurredAt,
        accountId: "acc-1",
        categoryId: "cat-1",
        createdBy: "u1",
        updatedBy: "u1",
        createdAt: occurredAt,
        updatedAt: occurredAt,
        schemaVersion: 2,
      }),
    };
  };

  it("ordena por occurredAt desc con documentId() desc como desempate", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", {}, 20);

    expect(mockedOrderBy).toHaveBeenNthCalledWith(1, "occurredAt", "desc");
    expect(mockedOrderBy).toHaveBeenNthCalledWith(2, "__name__", "desc");
  });

  it("U-05.2: order 'asc' invierte ambos orderBy juntos (misma lectura del índice desc)", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", { order: "asc" }, 20);

    expect(mockedOrderBy).toHaveBeenNthCalledWith(1, "occurredAt", "asc");
    expect(mockedOrderBy).toHaveBeenNthCalledWith(2, "__name__", "asc");
  });

  it("filtra por cuenta, categoría y rango de fecha con `where`", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listTransactionsPage(
      "space-1",
      {
        accountId: "acc-1",
        categoryId: "cat-1",
        startAt: new Date("2026-08-01"),
        endAt: new Date("2026-08-31"),
      },
      20
    );

    expect(mockedWhere).toHaveBeenCalledWith("accountId", "==", "acc-1");
    expect(mockedWhere).toHaveBeenCalledWith("categoryId", "==", "cat-1");
    expect(mockedWhere).toHaveBeenCalledWith("occurredAt", ">=", new Date("2026-08-01"));
    expect(mockedWhere).toHaveBeenCalledWith("occurredAt", "<=", new Date("2026-08-31"));
  });

  it("sin filtros no agrega restricciones `where`", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", {}, 20);

    expect(mockedWhere).not.toHaveBeenCalled();
  });

  it.each([undefined, "cat-1"])("limita el mes de presupuesto en el servidor (categoría %s)", async (categoryId) => {
    mockedGetDocs.mockResolvedValue({ docs: [] });
    const startAt = new Date("2026-07-01T05:00:00Z");
    const endBefore = new Date("2026-08-01T05:00:00Z");
    await listTransactionsPage("space-1", { categoryId, startAt, endBefore }, 20);

    expect(collection).toHaveBeenCalledWith(expect.anything(), "spaces", "space-1", "transactions");
    expect(mockedWhere.mock.calls).toEqual([
      ...(categoryId ? [["categoryId", "==", categoryId]] : []),
      ["occurredAt", ">=", startAt],
      ["occurredAt", "<", endBefore],
    ]);
  });

  it.each(["failed-precondition", "permission-denied", "unavailable"])(
    "conserva el código rechazado por getDocs (%s)",
    async (code) => {
      const error = new FirebaseError(code, "fixture");
      mockedGetDocs.mockRejectedValue(error);
      await expect(listTransactionsPage("space-1", { categoryId: "cat-1" }, 20))
        .rejects.toBe(error);
    },
  );

  it("rechaza una página si falla la conversión de datos después de getDocs", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [{ id: "bad-tx", data: () => ({}) }] });
    await expect(listTransactionsPage("space-1", {}, 20)).rejects.toMatchObject({
      name: "ZodError",
      issues: expect.any(Array),
    });
  });

  it("agrega startAfter con el cursor cuando se pasa uno", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });
    const cursor = { occurredAt: Timestamp.fromDate(new Date("2026-08-01")), id: "tx-9" };

    await listTransactionsPage("space-1", {}, 20, cursor);

    expect(mockedStartAfter).toHaveBeenCalledWith(cursor.occurredAt, cursor.id);
  });

  it("no llama startAfter sin cursor (primera página)", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", {}, 20);

    expect(mockedStartAfter).not.toHaveBeenCalled();
  });

  it("nextCursor es null cuando la página trae menos documentos que pageSize", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [makeDocSnap("tx-1", new Date("2026-08-01"))] });

    const page = await listTransactionsPage("space-1", {}, 20);

    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBeNull();
  });

  it.each(["asc", "desc"] as const)("pasa el timestamp sub-ms exacto y el ID al paginar %s", async (order) => {
    const earlier = new Timestamp(1_780_000_000, 100_000);
    const later = new Timestamp(1_780_000_000, 400_000);
    const docs = [makeDocSnap("earlier", earlier), makeDocSnap("later", later)];
    if (order === "desc") docs.reverse();
    mockedGetDocs.mockResolvedValueOnce({ docs }).mockResolvedValueOnce({ docs: [] });

    const page = await listTransactionsPage("space-1", { order }, 2);
    expect(page.items[0].occurredAt).toEqual(page.items[1].occurredAt);
    expect(page.nextCursor).not.toBeNull();
    const expected = order === "asc" ? later : earlier;
    expect(page.nextCursor?.occurredAt).toBe(expected);
    await listTransactionsPage("space-1", { order }, 2, page.nextCursor!);
    expect(mockedStartAfter.mock.calls[0][0]).toBe(expected);
    expect(mockedStartAfter).toHaveBeenCalledWith(expected, docs[1].id);
    expect(mockedOrderBy.mock.calls).toEqual([
      ["occurredAt", order], ["__name__", order],
      ["occurredAt", order], ["__name__", order],
    ]);
  });
});

describe("createTransaction", () => {
  it("crea un ingreso válido como posted", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));
    mockedAddDoc.mockResolvedValue({ id: "tx-new" });

    const tx = await createTransaction("space-1", "u1", {
      type: "income",
      amountMinor: 50_000,
      currency: "COP",
      occurredAt: new Date("2026-08-13"),
      accountId: "acc-1",
      categoryId: "cat-1",
    });

    expect(tx.id).toBe("tx-new");
    expect(mockedAddDoc).toHaveBeenCalledTimes(1);
    const payload = mockedAddDoc.mock.calls[0][1];
    expect(payload).toMatchObject({
      type: "income",
      status: "posted",
      createdBy: "u1",
      updatedBy: "u1",
      schemaVersion: 2,
    });
  });

  it("crea una transferencia válida entre dos cuentas distintas", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockImplementation((_spaceId: string, accountId: string) =>
      Promise.resolve(activeAccount(accountId))
    );
    mockedAddDoc.mockResolvedValue({ id: "tx-transfer" });

    const tx = await createTransaction("space-1", "u1", {
      type: "transfer",
      amountMinor: 15_000,
      currency: "COP",
      occurredAt: new Date("2026-08-13"),
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });

    expect(tx.type).toBe("transfer");
    const payload = mockedAddDoc.mock.calls[0][1];
    expect(payload.accountId).toBeUndefined();
    expect(payload.categoryId).toBeUndefined();
    expect(mockedGetSpaceCategory).not.toHaveBeenCalled();
  });

  it("una transferencia creada no cambia el patrimonio total del espacio (cierre S-05.4)", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockImplementation((_spaceId: string, accountId: string) =>
      Promise.resolve(activeAccount(accountId))
    );
    mockedAddDoc.mockResolvedValue({ id: "tx-transfer" });

    const tx = await createTransaction("space-1", "u1", {
      type: "transfer",
      amountMinor: 15_000,
      currency: "COP",
      occurredAt: new Date("2026-08-13"),
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });

    const makeAccount = (overrides: Partial<Account>): Account => ({
      id: "acc",
      name: "Cuenta",
      type: "cash",
      currency: "COP",
      openingBalanceMinor: 0,
      includeInTotal: true,
      sortOrder: 0,
      createdBy: "u1",
      createdAt: new Date(),
      updatedAt: new Date(),
      schemaVersion: 2,
      ...overrides,
    });
    const accounts = [
      makeAccount({ id: "acc-origin", openingBalanceMinor: 50_000 }),
      makeAccount({ id: "acc-dest", openingBalanceMinor: 10_000 }),
    ];

    expect(calculateSpaceBalance(accounts, [tx])).toBe(60_000);
  });

  it("rechaza un monto inválido antes de escribir", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await expect(
      createTransaction("space-1", "u1", {
        type: "income",
        amountMinor: -1,
        currency: "COP",
        occurredAt: new Date(),
        accountId: "acc-1",
        categoryId: "cat-1",
      })
    ).rejects.toThrow(/Monto inválido/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("rechaza un ingreso sin accountId/categoryId", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);

    await expect(
      createTransaction("space-1", "u1", {
        type: "income",
        amountMinor: 10_000,
        currency: "COP",
        occurredAt: new Date(),
      })
    ).rejects.toThrow(/requiere accountId/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("rechaza una transferencia con la misma cuenta de origen y destino", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));

    await expect(
      createTransaction("space-1", "u1", {
        type: "transfer",
        amountMinor: 10_000,
        currency: "COP",
        occurredAt: new Date(),
        sourceAccountId: "acc-1",
        destinationAccountId: "acc-1",
      })
    ).rejects.toThrow(/cuentas distintas/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("rechaza una categoría que no corresponde al tipo de transacción", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-1"));

    await expect(
      createTransaction("space-1", "u1", {
        type: "income",
        amountMinor: 10_000,
        currency: "COP",
        occurredAt: new Date(),
        accountId: "acc-1",
        categoryId: "cat-1",
      })
    ).rejects.toThrow(/no corresponde al tipo/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("rechaza una cuenta archivada en un registro nuevo", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(archivedAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await expect(
      createTransaction("space-1", "u1", {
        type: "income",
        amountMinor: 10_000,
        currency: "COP",
        occurredAt: new Date(),
        accountId: "acc-1",
        categoryId: "cat-1",
      })
    ).rejects.toThrow(/archivada/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("rechaza una moneda distinta a la del espacio", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await expect(
      createTransaction("space-1", "u1", {
        type: "income",
        amountMinor: 10_000,
        currency: "USD",
        occurredAt: new Date(),
        accountId: "acc-1",
        categoryId: "cat-1",
      })
    ).rejects.toThrow(/Moneda inválida/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });
});

describe("updateTransaction", () => {
  const existingIncome = (overrides: Record<string, unknown> = {}) => ({
    id: "tx-1",
    data: () => ({
      type: "income",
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
    }),
  });

  it("lanza si la transacción no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(updateTransaction("space-1", "tx-missing", "u1", { note: "x" })).rejects.toThrow(
      "Transacción no encontrada: tx-missing"
    );
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("rechaza cambiar el tipo de una transacción vinculada a una obligación", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      ...existingIncome({ billOccurrenceId: "occ-1" }),
    });

    await expect(
      updateTransaction("space-1", "tx-1", "u1", { type: "expense" })
    ).rejects.toThrow(/vinculada a una obligación/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("permite editar note sin tocar accountId aunque la cuenta ya esté archivada (selección conservada)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(archivedAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    const result = await updateTransaction("space-1", "tx-1", "u1", { note: "Nuevo detalle" });

    expect(result.id).toBe("tx-1");
    expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ note: "Nuevo detalle" });
  });

  it("rechaza seleccionar explícitamente una cuenta archivada", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockImplementation((_spaceId: string, accountId: string) =>
      Promise.resolve(
        accountId === "acc-archived" ? archivedAccount(accountId) : activeAccount(accountId)
      )
    );
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await expect(
      updateTransaction("space-1", "tx-1", "u1", { accountId: "acc-archived" })
    ).rejects.toThrow(/archivada/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("permite anular una transacción publicada (posted -> void)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    const result = await updateTransaction("space-1", "tx-1", "u1", { status: "void" });

    expect(result.id).toBe("tx-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload.status).toBe("void");
  });

  it("rechaza despublicar una transacción (posted -> pending)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await expect(
      updateTransaction("space-1", "tx-1", "u1", { status: "pending" })
    ).rejects.toThrow(/No se puede cambiar el estado/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("rechaza reactivar una transacción ya anulada (void -> posted)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome({ status: "void" }) });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await expect(
      updateTransaction("space-1", "tx-1", "u1", { status: "posted" })
    ).rejects.toThrow(/No se puede cambiar el estado/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("cambia de income a transfer soltando accountId/categoryId con deleteField", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockImplementation((_spaceId: string, accountId: string) =>
      Promise.resolve(activeAccount(accountId))
    );

    const result = await updateTransaction("space-1", "tx-1", "u1", {
      type: "transfer",
      accountId: null,
      categoryId: null,
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });

    expect(result.id).toBe("tx-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload.type).toBe("transfer");
    expect(payload.accountId).toBe("__deleteField__");
    expect(payload.categoryId).toBe("__deleteField__");
    expect(payload.sourceAccountId).toBe("acc-origin");
    expect(payload.destinationAccountId).toBe("acc-dest");
    expect(deleteField).toHaveBeenCalled();
  });
});
