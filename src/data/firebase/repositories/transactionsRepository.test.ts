import { FirebaseError } from "firebase/app";
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocsFromServer,
  orderBy,
  query,
  runTransaction,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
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
import { UnconfirmedWriteError } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";
import { Account } from "../../../models/Account";
import { calculateSpaceBalance } from "../../../features/accounts/balanceSelector";
import { ArchivedSelectionError } from "../../../features/transactions/transactionInvariants";
import { GoalContributionLockedError } from "../../../features/goals/goalInvariants";

jest.mock("../../../database", () => ({ database: {}, auth: { currentUser: { uid: "u1" } } }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn((_db, ...path) => ({ __type: "doc", path, id: path.at(-1) ?? "tx-new" })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  where: jest.fn(),
  documentId: jest.fn(() => "__name__"),
  startAfter: jest.fn(),
  getDoc: jest.fn(),
  setDoc: jest.fn(),
  getDocsFromServer: jest.fn(),
  updateDoc: jest.fn(),
  runTransaction: jest.fn(),
  writeBatch: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
  serverTimestamp: jest.fn(() => "__serverTimestamp__"),
}));

jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));

const mockedSetDoc = setDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocsFromServer = getDocsFromServer as jest.Mock;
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
  const set = jest.fn((_ref, data) => { saved = { ...data, updatedAt: now }; });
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
    const set = jest.fn((_ref, data) => { saved = { ...data, updatedAt: now }; });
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
    await expect(save()).resolves.toMatchObject({ id: "attempt", type, updatedAt: expect.any(Date) });
    expect(set.mock.calls[0][1]).toMatchObject({ createdAt: expect.any(Date), updatedAt: "__serverTimestamp__" });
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
  mockedSetDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocsFromServer.mockReset();
  mockedGetDocsFromServer.mockReset();
  mockedUpdateDoc.mockReset();
  mockedGetSpace.mockReset();
  mockedGetAccount.mockReset();
  mockedGetSpaceCategory.mockReset();
});

describe("listTransactions", () => {
  it("mapea los documentos a FinanceTransaction[]", async () => {
    const now = new Date();
    mockedGetDocsFromServer.mockResolvedValue({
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
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });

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
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", {}, 20);

    expect(mockedOrderBy).toHaveBeenNthCalledWith(1, "occurredAt", "desc");
    expect(mockedOrderBy).toHaveBeenNthCalledWith(2, "__name__", "desc");
  });

  it("U-05.2: order 'asc' invierte ambos orderBy juntos (misma lectura del índice desc)", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", { order: "asc" }, 20);

    expect(mockedOrderBy).toHaveBeenNthCalledWith(1, "occurredAt", "asc");
    expect(mockedOrderBy).toHaveBeenNthCalledWith(2, "__name__", "asc");
  });

  it("filtra por cuenta, categoría y rango de fecha con `where`", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });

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
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", {}, 20);

    expect(mockedWhere).not.toHaveBeenCalled();
  });

  it.each([undefined, "cat-1"])("limita el mes de presupuesto en el servidor (categoría %s)", async (categoryId) => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });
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
    "conserva el código rechazado por Firestore (%s)",
    async (code) => {
      const error = new FirebaseError(code, "fixture");
      mockedGetDocsFromServer.mockRejectedValue(error);
      await expect(listTransactionsPage("space-1", { categoryId: "cat-1" }, 20))
        .rejects.toBe(error);
    },
  );

  it("salta un movimiento ilegible, lo registra y sigue ofreciendo la página siguiente", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const last = makeDocSnap("tx-1", new Date("2026-08-01"));
    mockedGetDocsFromServer.mockResolvedValue({
      docs: [{ id: "bad-tx", ref: { path: "spaces/space-1/transactions/bad-tx" }, data: () => ({}) }, last],
    });

    const page = await listTransactionsPage("space-1", {}, 2);

    expect(page.items.map(({ id }) => id)).toEqual(["tx-1"]);
    expect(page.nextCursor?.id).toBe("tx-1");
    expect(logged.mock.calls[0][0]).toContain("transactions/bad-tx");
    logged.mockRestore();
  });

  it("agrega startAfter con el cursor cuando se pasa uno", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });
    const cursor = { occurredAt: Timestamp.fromDate(new Date("2026-08-01")), id: "tx-9" };

    await listTransactionsPage("space-1", {}, 20, cursor);

    expect(mockedStartAfter).toHaveBeenCalledWith(cursor.occurredAt, cursor.id);
  });

  it("no llama startAfter sin cursor (primera página)", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });

    await listTransactionsPage("space-1", {}, 20);

    expect(mockedStartAfter).not.toHaveBeenCalled();
  });

  it("nextCursor es null cuando la página trae menos documentos que pageSize", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [makeDocSnap("tx-1", new Date("2026-08-01"))] });

    const page = await listTransactionsPage("space-1", {}, 20);

    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBeNull();
  });

  it.each(["asc", "desc"] as const)("pasa el timestamp sub-ms exacto y el ID al paginar %s", async (order) => {
    const earlier = new Timestamp(1_780_000_000, 100_000);
    const later = new Timestamp(1_780_000_000, 400_000);
    const docs = [makeDocSnap("earlier", earlier), makeDocSnap("later", later)];
    if (order === "desc") docs.reverse();
    mockedGetDocsFromServer.mockResolvedValueOnce({ docs }).mockResolvedValueOnce({ docs: [] });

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

    const tx = await createTransaction("space-1", "u1", {
      type: "income",
      amountMinor: 50_000,
      currency: "COP",
      occurredAt: new Date("2026-08-13"),
      accountId: "acc-1",
      categoryId: "cat-1",
    });

    expect(tx.id).toBe("tx-new");
    expect(tx.updatedAt).toBeInstanceOf(Date);
    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
    const payload = mockedSetDoc.mock.calls[0][1];
    expect(payload).toMatchObject({
      type: "income",
      status: "posted",
      createdBy: "u1",
      updatedBy: "u1",
      createdAt: expect.any(Date),
      updatedAt: "__serverTimestamp__",
      schemaVersion: 2,
    });
  });

  it("crea una transferencia válida entre dos cuentas distintas", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockImplementation((_spaceId: string, accountId: string) =>
      Promise.resolve(activeAccount(accountId))
    );

    const tx = await createTransaction("space-1", "u1", {
      type: "transfer",
      amountMinor: 15_000,
      currency: "COP",
      occurredAt: new Date("2026-08-13"),
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });

    expect(tx.type).toBe("transfer");
    const payload = mockedSetDoc.mock.calls[0][1];
    expect(payload.accountId).toBeUndefined();
    expect(payload.categoryId).toBeUndefined();
    expect(mockedGetSpaceCategory).not.toHaveBeenCalled();
  });

  it("una transferencia creada no cambia el patrimonio total del espacio (cierre S-05.4)", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockImplementation((_spaceId: string, accountId: string) =>
      Promise.resolve(activeAccount(accountId))
    );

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

  it("al reintentar el mismo intento escribe el mismo documento, con la misma fecha de creación", async () => {
    jest.useFakeTimers();
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));
    const input = {
      type: "income" as const, amountMinor: 50_000, currency: "COP" as const, occurredAt: new Date("2026-08-13"),
      accountId: "acc-1", categoryId: "cat-1", attempt: {},
    };
    mockedSetDoc.mockReturnValueOnce(new Promise(() => {}));
    const first = createTransaction("space-1", "u1", input).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(first).resolves.toBeInstanceOf(UnconfirmedWriteError);

    await createTransaction("space-1", "u1", { ...input, amountMinor: 60_000 });
    const [[firstRef, firstData], [retryRef, retryData]] = mockedSetDoc.mock.calls;
    expect(retryRef.id).toBe(firstRef.id);
    expect(retryData.createdAt).toBe(firstData.createdAt);
    expect(retryData.amountMinor).toBe(60_000);
    expect(retryData).not.toHaveProperty("attempt");
    jest.useRealTimers();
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
    expect(mockedSetDoc).not.toHaveBeenCalled();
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
    expect(mockedSetDoc).not.toHaveBeenCalled();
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
    expect(mockedSetDoc).not.toHaveBeenCalled();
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
    expect(mockedSetDoc).not.toHaveBeenCalled();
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
    expect(mockedSetDoc).not.toHaveBeenCalled();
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
    expect(mockedSetDoc).not.toHaveBeenCalled();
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

  describe("con las cuentas y la categoría archivadas después de guardar", () => {
    const transfer = existingIncome({
      type: "transfer", accountId: undefined, categoryId: undefined, sourceAccountId: "acc-1", destinationAccountId: "acc-2",
    });
    beforeEach(() => {
      mockedUpdateDoc.mockReset().mockResolvedValue(undefined);
      jest.mocked(getDocsFromServer).mockReset().mockResolvedValue({ docs: [] } as never);
      mockedGetSpace.mockResolvedValue(SPACE_COP);
      mockedGetAccount.mockImplementation(async (_space: string, id: string) => archivedAccount(id));
      mockedGetSpaceCategory.mockImplementation(async (_space: string, id: string) => ({ ...incomeCategory(id), archivedAt: new Date() }));
    });

    it.each([
      ["ingreso", existingIncome(), { accountId: "acc-1", categoryId: "cat-1" }],
      ["transferencia", transfer, { sourceAccountId: "acc-1", destinationAccountId: "acc-2" }],
    ])("%s: deja corregir el monto aunque el formulario reenvíe las mismas", async (_name, saved, references) => {
      mockedGetDoc.mockResolvedValue({ exists: () => true, ...saved });
      await updateTransaction("space-1", "tx-1", "u1", { amountMinor: 1, note: "Pan", ...references });
      expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["cuenta", existingIncome(), { accountId: "acc-9" }, "La cuenta elegida está archivada. Elige otra."],
      ["categoría", existingIncome(), { categoryId: "cat-9" }, "La categoría elegida está archivada. Elige otra."],
      ["origen", transfer, { sourceAccountId: "acc-9" }, "La cuenta de origen está archivada. Elige otra."],
      ["destino", transfer, { destinationAccountId: "acc-9" }, "La cuenta de destino está archivada. Elige otra."],
    ])("elegir otra archivada se rechaza y dice cuál: %s", async (_name, saved, patch, message) => {
      mockedGetDoc.mockResolvedValue({ exists: () => true, ...saved });
      const error = await updateTransaction("space-1", "tx-1", "u1", patch).catch((reason: unknown) => reason);
      expect(error).toBeInstanceOf(ArchivedSelectionError);
      expect((error as Error).message).toBe(message);
      expect(mockedUpdateDoc).not.toHaveBeenCalled();
    });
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

  it("a los 15 s sin respuesta avisa de que el cambio no está confirmado", async () => {
    jest.useFakeTimers();
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));
    mockedUpdateDoc.mockReturnValueOnce(new Promise(() => {}));

    const result = updateTransaction("space-1", "tx-1", "u1", { note: "Pan" }).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(result).resolves.toBeInstanceOf(UnconfirmedWriteError);
    jest.useRealTimers();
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

  it("con payee y note en null borra los campos, y si no llegan no los toca", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome({ payee: "Empresa", note: "Vieja" }) });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await updateTransaction("space-1", "tx-1", "u1", { payee: null, note: null });
    await updateTransaction("space-1", "tx-1", "u1", { amountMinor: 20_000 });

    expect(mockedUpdateDoc.mock.calls[0][1]).toMatchObject({ payee: "__deleteField__", note: "__deleteField__" });
    expect(mockedUpdateDoc.mock.calls[1][1]).not.toHaveProperty("payee");
    expect(mockedUpdateDoc.mock.calls[1][1]).not.toHaveProperty("note");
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

  describe("gasto de un pago programado", () => {
    const paidExpense = (overrides: Record<string, unknown> = {}) => ({
      exists: () => true, ...existingIncome({ type: "expense", billOccurrenceId: "occ-1", ...overrides }),
    });
    const occurredAt = new Date("2026-08-03");
    const update = jest.fn();
    const commit = jest.fn();

    beforeEach(() => {
      update.mockReset();
      commit.mockReset().mockResolvedValue(undefined);
      jest.mocked(writeBatch).mockReset().mockReturnValue({ update, commit } as never);
      mockedUpdateDoc.mockReset().mockResolvedValue(undefined);
      mockedGetDoc.mockReset().mockResolvedValue(paidExpense());
      mockedGetSpace.mockResolvedValue(SPACE_COP);
      mockedGetAccount.mockImplementation(async (_space: string, id: string) => activeAccount(id));
      mockedGetSpaceCategory.mockResolvedValue({ id: "cat-1", type: "expense", archivedAt: null });
    });

    it("al editarlo cambia también el monto, la fecha y la cuenta de la cuota, en la misma operación", async () => {
      await expect(updateTransaction("space-1", "tx-1", "u1", { amountMinor: 12_000, occurredAt, accountId: "acc-2" }))
        .resolves.toMatchObject({ billPaymentUpdated: true });
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ id: "tx-1" }),
        expect.objectContaining({ amountMinor: 12_000, occurredAt, accountId: "acc-2", updatedAt: "__serverTimestamp__" }),
      );
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ path: ["spaces", "space-1", "billOccurrences", "occ-1"] }),
        { amountMinor: 12_000, paidAt: occurredAt, paidFromAccountId: "acc-2", updatedAt: expect.any(Date) },
      );
      expect(commit).toHaveBeenCalledTimes(1);
      expect(mockedUpdateDoc).not.toHaveBeenCalled();
    });

    it("si no responde, avisa a los 15 s", async () => {
      jest.useFakeTimers();
      commit.mockReturnValue(new Promise(() => {}));
      const result = updateTransaction("space-1", "tx-1", "u1", { amountMinor: 1 }).catch((error: unknown) => error);
      await jest.advanceTimersByTimeAsync(15_000);
      await expect(result).resolves.toBeInstanceOf(UnconfirmedWriteError);
      jest.useRealTimers();
    });

    it.each([
      ["cambiar solo la nota", {}, { note: "Pan" }],
      ["un gasto ya anulado: la cuota puede tener otro pago", { status: "void" }, { amountMinor: 1 }],
    ])("no toca la cuota: %s", async (_name, saved, patch) => {
      mockedGetDoc.mockResolvedValue(paidExpense(saved));
      await updateTransaction("space-1", "tx-1", "u1", patch);
      expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
      expect(writeBatch).not.toHaveBeenCalled();
    });
  });

  describe("transferencia ligada a un aporte", () => {
    const occurredAt = new Date("2026-08-01");
    const common = { createdBy: "u1", createdAt: occurredAt, updatedAt: occurredAt, schemaVersion: 2 };
    const contribution = {
      id: "c-1",
      exists: () => true,
      data: () => ({
        ...common, goalId: "goal-1", amountMinor: 10_000, currency: "COP", source: "transfer",
        transactionId: "tx-1", sourceAccountId: "acc-1", occurredAt,
      }),
    };
    const goal = {
      id: "goal-1",
      exists: () => true,
      data: () => ({
        ...common, name: "Viaje", targetAmountMinor: 50_000, currency: "COP", icon: "flight", color: "#37CAA0", status: "active",
      }),
    };
    const tx = { get: jest.fn(), update: jest.fn(), delete: jest.fn() };

    beforeEach(() => {
      Object.values(tx).forEach((mock) => mock.mockReset());
      tx.get.mockImplementation(async ({ path }: { path: string[] }) => path.includes("goals") ? goal : contribution);
      jest.mocked(runTransaction).mockReset().mockImplementation(async (_database, update) => update(tx as never));
      mockedGetDoc.mockResolvedValue({
        exists: () => true,
        ...existingIncome({
          type: "transfer", accountId: undefined, categoryId: undefined,
          sourceAccountId: "acc-1", destinationAccountId: "acc-2",
        }),
      });
      mockedGetSpace.mockResolvedValue(SPACE_COP);
      mockedGetAccount.mockImplementation((_spaceId: string, accountId: string) => Promise.resolve(activeAccount(accountId)));
      mockedGetDocsFromServer.mockResolvedValue({ docs: [contribution] });
    });

    it("al anularla deshace el aporte en la misma operación", async () => {
      await expect(updateTransaction("space-1", "tx-1", "u1", { status: "void" }))
        .resolves.toMatchObject({ id: "tx-1", goalContributionUndone: true });

      expect(mockedWhere).toHaveBeenCalledWith("transactionId", "==", "tx-1");
      expect(runTransaction).toHaveBeenCalledTimes(1);
      expect(tx.delete.mock.calls[0][0].path).toEqual(["spaces", "space-1", "goalContributions", "c-1"]);
      expect(tx.update).toHaveBeenCalledTimes(1);
      expect(tx.update).toHaveBeenCalledWith(
        expect.objectContaining({ path: ["spaces", "space-1", "transactions", "tx-1"] }),
        expect.objectContaining({ status: "void", updatedBy: "u1", updatedAt: "__serverTimestamp__" }),
      );
      expect(mockedUpdateDoc).not.toHaveBeenCalled();
    });

    it("si la operación con el aporte no responde, tampoco se queda esperando", async () => {
      jest.useFakeTimers();
      jest.mocked(runTransaction).mockReturnValueOnce(new Promise(() => {}));
      const result = updateTransaction("space-1", "tx-1", "u1", { status: "void" }).catch((error: unknown) => error);
      await jest.advanceTimersByTimeAsync(15_000);
      await expect(result).resolves.toBeInstanceOf(UnconfirmedWriteError);
      jest.useRealTimers();
    });

    it("sin aporte ligado, solo anula la transferencia", async () => {
      mockedGetDocsFromServer.mockResolvedValue({ docs: [] });
      await expect(updateTransaction("space-1", "tx-1", "u1", { status: "void" }))
        .resolves.toMatchObject({ id: "tx-1", goalContributionUndone: false });
      expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
      expect(runTransaction).not.toHaveBeenCalled();
    });

    it.each([
      ["el importe", { amountMinor: 1 }],
      ["la cuenta de origen", { sourceAccountId: "acc-3" }],
      ["la cuenta de destino", { destinationAccountId: "acc-3" }],
      ["el tipo", { type: "expense" as const, sourceAccountId: null, destinationAccountId: null, accountId: "acc-1", categoryId: "cat-1" }],
    ])("rechaza cambiar %s", async (_label, patch) => {
      await expect(updateTransaction("space-1", "tx-1", "u1", patch)).rejects.toBeInstanceOf(GoalContributionLockedError);
      expect(mockedUpdateDoc).not.toHaveBeenCalled();
    });

    it("permite la fecha y la nota sin consultar aportes, aunque lleguen los demás datos iguales", async () => {
      await updateTransaction("space-1", "tx-1", "u1", {
        amountMinor: 10_000, currency: "COP", sourceAccountId: "acc-1", destinationAccountId: "acc-2",
        occurredAt: new Date("2026-08-02"), note: "Corregida",
      });
      expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
      expect(mockedGetDocsFromServer).not.toHaveBeenCalled();
    });
  });

  it("anular o cambiar el importe de un ingreso no consulta aportes", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingIncome() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-1"));

    await updateTransaction("space-1", "tx-1", "u1", { amountMinor: 1 });
    await updateTransaction("space-1", "tx-1", "u1", { status: "void" });

    expect(mockedGetDocsFromServer).not.toHaveBeenCalled();
    expect(mockedUpdateDoc).toHaveBeenCalledTimes(2);
  });
});
