import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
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
import { getSpace } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  addDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
}));

jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));

const mockedAddDoc = addDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;
const mockedSetDoc = setDoc as jest.Mock;
const mockedUpdateDoc = updateDoc as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  (doc as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedAddDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
  mockedSetDoc.mockReset();
  mockedUpdateDoc.mockReset();
  mockedGetSpace.mockReset();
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
  it("no crea una cuenta nueva si ya existe (idempotente)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true });

    const accountId = await ensureUnassignedAccount("space-1", "u1");

    expect(accountId).toBe(UNASSIGNED_ACCOUNT_ID);
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("crea la cuenta 'Sin asignar' con saldo inicial 0 y la moneda del espacio cuando no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });
    mockedGetSpace.mockResolvedValue({
      id: "space-1",
      baseCurrency: "COP",
    });
    mockedSetDoc.mockResolvedValue(undefined);

    const accountId = await ensureUnassignedAccount("space-1", "u1");

    expect(accountId).toBe(UNASSIGNED_ACCOUNT_ID);
    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
    const payload = mockedSetDoc.mock.calls[0][1];
    expect(payload).toMatchObject({
      name: "Sin asignar",
      currency: "COP",
      openingBalanceMinor: 0,
      includeInTotal: true,
      createdBy: "u1",
      schemaVersion: 2,
    });
  });
});
