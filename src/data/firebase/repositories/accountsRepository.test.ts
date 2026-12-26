import { FirebaseError } from "firebase/app";
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocsFromServer,
  query,
  runTransaction,
  setDoc,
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
  doc: jest.fn((...path) => ({ id: path.length === 1 ? "acc-new" : path[path.length - 1] })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  setDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocFromServer: jest.fn(),
  getDocsFromServer: jest.fn(),
  runTransaction: jest.fn(),
  updateDoc: jest.fn(),
}));

const mockedSetDoc = setDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocFromServer = getDocFromServer as jest.Mock;
const mockedGetDocsFromServer = getDocsFromServer as jest.Mock;
const mockedRunTransaction = runTransaction as jest.Mock;
const mockedUpdateDoc = updateDoc as jest.Mock;

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  (doc as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedSetDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocFromServer.mockReset();
  mockedGetDocsFromServer.mockReset();
  mockedRunTransaction.mockReset();
  mockedUpdateDoc.mockReset();
});

describe("listAccounts", () => {
  it("mapea los documentos ordenados a Account[]", async () => {
    const now = new Date();
    mockedGetDocsFromServer.mockResolvedValue({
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

  it("sin red falla en lugar de decir que no hay cuentas", async () => {
    const offline = new FirebaseError("unavailable", "offline");
    mockedGetDocsFromServer.mockRejectedValue(offline);
    await expect(listAccounts("space-1")).rejects.toBe(offline);
  });

  it("una cuenta ilegible no oculta las demás, pero leerla sola sigue fallando", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const now = new Date();
    const stored = (id: string, openingBalanceMinor: number) => ({
      id,
      exists: () => true,
      ref: { path: `spaces/space-1/accounts/${id}` },
      data: () => ({
        name: "Nequi", type: "wallet", currency: "COP", openingBalanceMinor, includeInTotal: true,
        sortOrder: 0, createdBy: "u1", createdAt: now, updatedAt: now, schemaVersion: 2,
      }),
    });
    mockedGetDocsFromServer.mockResolvedValue({ docs: [stored("rota", -1), stored("sana", 10)] });
    await expect(listAccounts("space-1")).resolves.toEqual([expect.objectContaining({ id: "sana" })]);
    expect(logged.mock.calls[0].join(" ")).toContain("spaces/space-1/accounts/rota");

    mockedGetDoc.mockResolvedValue(stored("rota", -1));
    await expect(getAccount("space-1", "rota")).rejects.toThrow();
    logged.mockRestore();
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

    expect(mockedSetDoc).not.toHaveBeenCalled();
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

    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("crea la cuenta con los datos provistos", async () => {
    mockedSetDoc.mockResolvedValue(undefined);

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
    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
    const payload = mockedSetDoc.mock.calls[0][1];
    expect(payload).toMatchObject({
      name: "Nequi",
      type: "wallet",
      openingBalanceMinor: 200000,
      createdBy: "u1",
      schemaVersion: 2,
    });
  });
});

describe("createAccount — reintento", () => {
  it("escribe el mismo documento, con la misma fecha de creación y sin guardar el intento", async () => {
    mockedSetDoc.mockResolvedValue(undefined);
    const attempt = {};
    const input = { name: "Nequi", type: "wallet" as const, currency: "COP" as const, openingBalanceMinor: 0, includeInTotal: true, sortOrder: 1, attempt };
    await createAccount("space-1", "u1", input);
    await createAccount("space-1", "u1", { ...input, name: "Nequi personal" });

    const [[firstRef, first], [secondRef, second]] = mockedSetDoc.mock.calls;
    expect(secondRef.id).toBe(firstRef.id);
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.name).toBe("Nequi personal");
    expect(first).not.toHaveProperty("attempt");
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
