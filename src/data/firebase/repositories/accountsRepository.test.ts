import { FirebaseError } from "firebase/app";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  query,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import {
  createAccount,
  ensureUnassignedAccount,
  getAccount,
  listAccounts,
  UNASSIGNED_ACCOUNT_ID,
  updateAccount,
} from "./accountsRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  addDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocFromServer: jest.fn(),
  getDocs: jest.fn(),
  runTransaction: jest.fn(),
  updateDoc: jest.fn(),
}));

const mockedAddDoc = addDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocFromServer = getDocFromServer as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;
const mockedRunTransaction = runTransaction as jest.Mock;
const mockedUpdateDoc = updateDoc as jest.Mock;

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  (doc as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedAddDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocFromServer.mockReset();
  mockedGetDocs.mockReset();
  mockedRunTransaction.mockReset();
  mockedUpdateDoc.mockReset();
});

describe("listAccounts", () => {
  it("mapea los documentos ordenados a Account[]", async () => {
    const now = new Date();
    mockedGetDocs.mockResolvedValue({
      docs: [
        {
          id: "acc-1",
          data: () => ({
            name: "Sin asignar",
            type: "cash",
            currency: "COP",
            openingBalanceMinor: 0,
            includeInTotal: true,
            sortOrder: 0,
            createdBy: "u1",
            createdAt: now,
            updatedAt: now,
            schemaVersion: 2,
          }),
        },
      ],
    });

    const accounts = await listAccounts("space-1");

    expect(accounts).toHaveLength(1);
    expect(accounts[0].id).toBe("acc-1");
  });
});

describe("getAccount", () => {
  it("lanza si la cuenta no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getAccount("space-1", "acc-missing")).rejects.toThrow(
      "Cuenta no encontrada: acc-missing"
    );
  });

  it("mapea la cuenta cuando existe", async () => {
    const now = new Date();
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "acc-1",
      data: () => ({
        name: "Nequi",
        type: "wallet",
        currency: "COP",
        openingBalanceMinor: 200000,
        includeInTotal: true,
        sortOrder: 1,
        createdBy: "u1",
        createdAt: now,
        updatedAt: now,
        schemaVersion: 2,
      }),
    });

    const account = await getAccount("space-1", "acc-1");

    expect(account.id).toBe("acc-1");
    expect(account.name).toBe("Nequi");
  });
});

describe("createAccount", () => {
  it("rechaza un saldo inicial negativo antes de escribir (invariante de saldo, ADR-0003)", async () => {
    await expect(
      createAccount("space-1", "u1", {
        name: "Rota",
        type: "cash",
        currency: "COP",
        openingBalanceMinor: -1,
        includeInTotal: true,
        sortOrder: 0,
      })
    ).rejects.toThrow();

    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("rechaza un saldo inicial no entero antes de escribir", async () => {
    await expect(
      createAccount("space-1", "u1", {
        name: "Rota",
        type: "cash",
        currency: "COP",
        openingBalanceMinor: 1.5,
        includeInTotal: true,
        sortOrder: 0,
      })
    ).rejects.toThrow();

    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("crea la cuenta con los datos provistos", async () => {
    mockedAddDoc.mockResolvedValue({ id: "acc-new" });

    const account = await createAccount("space-1", "u1", {
      name: "Nequi",
      type: "wallet",
      currency: "COP",
      openingBalanceMinor: 200000,
      includeInTotal: true,
      sortOrder: 1,
      color: "#37CAA0",
    });

    expect(account.id).toBe("acc-new");
    expect(account.name).toBe("Nequi");
    expect(mockedAddDoc).toHaveBeenCalledTimes(1);
    const payload = mockedAddDoc.mock.calls[0][1];
    expect(payload).toMatchObject({
      name: "Nequi",
      type: "wallet",
      openingBalanceMinor: 200000,
      createdBy: "u1",
      schemaVersion: 2,
    });
  });
});

describe("updateAccount", () => {
  it("rechaza actualizar a un saldo inicial negativo", async () => {
    await expect(
      updateAccount("space-1", "acc-1", { openingBalanceMinor: -5 })
    ).rejects.toThrow();

    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("actualiza los campos provistos", async () => {
    mockedUpdateDoc.mockResolvedValue(undefined);

    const result = await updateAccount("space-1", "acc-1", {
      name: "Nuevo nombre",
      archivedAt: new Date("2026-02-01"),
    });

    expect(result.id).toBe("acc-1");
    expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ name: "Nuevo nombre" });
  });
});

describe("ensureUnassignedAccount", () => {
  const get = jest.fn();
  const set = jest.fn();

  beforeEach(() => {
    get.mockReset();
    set.mockReset();
    mockedRunTransaction.mockImplementation((_db, callback) => callback({ get, set }));
  });

  it("no crea una cuenta nueva si ya existe (idempotente)", async () => {
    get.mockResolvedValue({ exists: () => true });

    const accountId = await ensureUnassignedAccount("space-1", "u1");

    expect(accountId).toBe(UNASSIGNED_ACCOUNT_ID);
    expect(get).toHaveBeenCalledTimes(1);
    expect(set).not.toHaveBeenCalled();
  });

  it("crea la cuenta 'Sin asignar' con saldo inicial 0 y la moneda del espacio cuando no existe", async () => {
    get.mockResolvedValueOnce({ exists: () => false }).mockResolvedValueOnce({
      id: "space-1",
      data: () => ({
        name: "Personal",
        type: "personal",
        ownerId: "u1",
        baseCurrency: "EUR",
        timezone: "Europe/Madrid",
        createdAt: new Date(),
        updatedAt: new Date(),
        schemaVersion: 2,
      }),
    });

    const accountId = await ensureUnassignedAccount("space-1", "u1");

    expect(accountId).toBe(UNASSIGNED_ACCOUNT_ID);
    expect(set).toHaveBeenCalledTimes(1);
    const payload = set.mock.calls[0][1];
    expect(payload).toMatchObject({
      name: "Sin asignar",
      currency: "EUR",
      openingBalanceMinor: 0,
      includeInTotal: true,
      createdBy: "u1",
      schemaVersion: 2,
    });
  });

  it("propaga una lectura denegada sin escribir", async () => {
    const denied = new Error("permission-denied");
    get.mockRejectedValue(denied);
    await expect(ensureUnassignedAccount("space-1", "u1")).rejects.toBe(denied);
    expect(set).not.toHaveBeenCalled();
  });

  it("solo acepta un commit denegado si el servidor confirma que la cuenta existe", async () => {
    const denied = new FirebaseError("permission-denied", "denegado");
    mockedRunTransaction.mockRejectedValue(denied);
    mockedGetDocFromServer
      .mockResolvedValueOnce({ exists: () => false })
      .mockResolvedValueOnce({ exists: () => true });
    await expect(ensureUnassignedAccount("space-1", "u1")).rejects.toBe(denied);
    await expect(ensureUnassignedAccount("space-1", "u1")).resolves.toBe(UNASSIGNED_ACCOUNT_ID);
    expect(set).not.toHaveBeenCalled();
  });
});
