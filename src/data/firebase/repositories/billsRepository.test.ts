import { addDoc, collection, doc, getDoc, getDocsFromServer, query, updateDoc, writeBatch } from "firebase/firestore";
import { ArchivedBillReferenceError } from "../../../features/bills/billInvariants";
import { UnconfirmedWriteError } from "../documentAccess";
import { createBill, createBillWithFirstOccurrence, getBill, listBills, updateBill } from "./billsRepository";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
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
  getDocsFromServer: jest.fn(),
  updateDoc: jest.fn(),
  writeBatch: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
}));

jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));

const mockedAddDoc = addDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocsFromServer as jest.Mock;
const mockedUpdateDoc = updateDoc as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedGetAccount = getAccount as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;

const SPACE_COP = { id: "space-1", baseCurrency: "COP" };
const expenseCategory = (id: string) => ({ id, type: "expense", archivedAt: null });
const incomeCategory = (id: string) => ({ id, type: "income", archivedAt: null });
const activeAccount = (id: string) => ({ id, currency: "COP", archivedAt: null });

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  (doc as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedAddDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
  mockedUpdateDoc.mockReset();
  mockedGetSpace.mockReset();
  mockedGetAccount.mockReset();
  mockedGetSpaceCategory.mockReset();
});

describe("listBills", () => {
  it("mapea los documentos a Bill[]", async () => {
    const now = new Date();
    mockedGetDocs.mockResolvedValue({
      docs: [
        {
          id: "bill-1",
          data: () => ({
            name: "Arriendo",
            defaultAmountMinor: 1_500_000,
            currency: "COP",
            categoryId: "cat-expense",
            recurrence: null,
            reminderOffsetsDays: [],
            timezone: "America/Bogota",
            active: true,
            createdBy: "u1",
            createdAt: now,
            updatedAt: now,
            schemaVersion: 2,
          }),
        },
      ],
    });

    const bills = await listBills("space-1");

    expect(bills).toHaveLength(1);
    expect(bills[0].id).toBe("bill-1");
  });
});

describe("getBill", () => {
  it("lanza si la obligación no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getBill("space-1", "bill-missing")).rejects.toThrow(
      "Obligación no encontrada: bill-missing"
    );
  });
});

describe("createBill", () => {
  const validInput = {
    name: "Arriendo",
    defaultAmountMinor: 1_500_000,
    currency: "COP",
    categoryId: "cat-expense",
    recurrence: null,
    reminderOffsetsDays: [7, 3, 1],
    timezone: "America/Bogota",
  };

  it("rechaza un monto no seguro antes de escribir", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));

    await expect(
      createBill("space-1", "u1", { ...validInput, defaultAmountMinor: 0 })
    ).rejects.toThrow(/Monto inválido/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("rechaza una categoría que no es de gasto", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-income"));

    await expect(
      createBill("space-1", "u1", { ...validInput, categoryId: "cat-income" })
    ).rejects.toThrow(/categoría de gasto/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("guarda la repetición sin campos vacíos, que Firestore rechaza", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedAddDoc.mockResolvedValue({ id: "new-bill" });
    await createBill("space-1", "u1", {
      ...validInput, recurrence: { frequency: "monthly", interval: 1, weekday: undefined, dayOfMonth: 5, startsAt: new Date(), endsAt: null, count: null },
    });
    const [, payload] = mockedAddDoc.mock.calls[mockedAddDoc.mock.calls.length - 1];
    expect(Object.keys(payload.recurrence)).toEqual(["frequency", "interval", "dayOfMonth", "startsAt", "endsAt", "count"]);
  });

  it("crea la obligación activa con los datos provistos", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedAddDoc.mockResolvedValue({ id: "bill-new" });

    const bill = await createBill("space-1", "u1", validInput);

    expect(bill.id).toBe("bill-new");
    expect(mockedAddDoc).toHaveBeenCalledTimes(1);
    const payload = mockedAddDoc.mock.calls[0][1];
    expect(payload).toMatchObject({
      name: "Arriendo",
      active: true,
      createdBy: "u1",
      schemaVersion: 2,
    });
  });

  it("acepta una cuenta predeterminada activa", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
    mockedAddDoc.mockResolvedValue({ id: "bill-new" });

    const bill = await createBill("space-1", "u1", { ...validInput, defaultAccountId: "acc-1" });

    expect(bill.id).toBe("bill-new");
    const payload = mockedAddDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ defaultAccountId: "acc-1" });
  });

  it("rechaza una cuenta predeterminada archivada", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue({
      id: "acc-archived",
      currency: "COP",
      archivedAt: new Date("2026-01-01"),
    });

    await expect(
      createBill("space-1", "u1", { ...validInput, defaultAccountId: "acc-archived" })
    ).rejects.toThrow(/archivada/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });
});

describe("createBillWithFirstOccurrence", () => {
  const bill = {
    name: "Arriendo", defaultAmountMinor: 1_500_000, currency: "COP" as const, categoryId: "cat-expense",
    recurrence: null, reminderOffsetsDays: [1], timezone: "America/Bogota",
  };
  const dueAt = new Date("2026-09-01T17:00:00Z");
  const batch = { set: jest.fn(), commit: jest.fn() };
  beforeEach(() => {
    batch.set.mockReset();
    batch.commit.mockReset().mockResolvedValue(undefined);
    (writeBatch as jest.Mock).mockReset().mockReturnValue(batch);
    let created = 0;
    (doc as jest.Mock).mockImplementation((_parent, ...path: string[]) => ({ id: path[path.length - 1] ?? `nuevo-${(created += 1)}` }));
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
  });

  it("guarda el pago y su primera cuota en un solo lote, y reintentar escribe los mismos documentos", async () => {
    batch.commit.mockRejectedValueOnce(new Error("sin red"));
    const attempt = {};
    await expect(createBillWithFirstOccurrence("space-1", "u1", { bill, dueAt, attempt })).rejects.toThrow("sin red");
    const saved = await createBillWithFirstOccurrence("space-1", "u1", { bill: { ...bill, name: "Arriendo apto" }, dueAt, attempt });

    expect(batch.commit).toHaveBeenCalledTimes(2);
    const [firstBill, firstCuota, secondBill, secondCuota] = batch.set.mock.calls;
    expect(secondBill[0].id).toBe(firstBill[0].id);
    expect(secondCuota[0].id).toBe(firstCuota[0].id);
    expect(secondBill[1].createdAt).toBe(firstBill[1].createdAt);
    expect(secondCuota[1].createdAt).toBe(firstCuota[1].createdAt);
    expect(secondBill[1]).toMatchObject({ name: "Arriendo apto", active: true, createdBy: "u1", schemaVersion: 2 });
    expect(secondCuota[1]).toMatchObject({ billId: saved.bill.id, dueAt, amountMinor: 1_500_000, status: "scheduled", schemaVersion: 2 });
    expect(saved.occurrence).toMatchObject({ id: secondCuota[0].id, billId: secondBill[0].id });
  });

  it("no escribe nada si el pago no es válido", async () => {
    await expect(createBillWithFirstOccurrence("space-1", "u1", {
      bill: { ...bill, defaultAmountMinor: 0 }, dueAt, attempt: {},
    })).rejects.toThrow(/Monto inválido/);
    expect(writeBatch).not.toHaveBeenCalled();
  });
});

describe("updateBill", () => {
  const existingBill = (overrides: Record<string, unknown> = {}) => ({
    id: "bill-1",
    data: () => ({
      name: "Arriendo",
      defaultAmountMinor: 1_500_000,
      currency: "COP",
      categoryId: "cat-expense",
      recurrence: null,
      reminderOffsetsDays: [],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: new Date("2026-08-01"),
      updatedAt: new Date("2026-08-01"),
      schemaVersion: 2,
      ...overrides,
    }),
  });

  it("lanza si la obligación no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(updateBill("space-1", "bill-missing", { note: "x" })).rejects.toThrow(
      "Obligación no encontrada: bill-missing"
    );
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("permite editar note sin tocar categoryId aunque ya esté archivada (selección conservada)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue({
      id: "cat-expense",
      type: "expense",
      archivedAt: new Date("2026-01-01"),
    });

    const result = await updateBill("space-1", "bill-1", { note: "Nueva nota" });

    expect(result.id).toBe("bill-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ note: "Nueva nota" });
  });

  it("con note en null borra el campo, y si no llega no lo toca", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill({ note: "Vieja" }) });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));

    await updateBill("space-1", "bill-1", { note: null });
    await updateBill("space-1", "bill-1", { name: "Arriendo 2" });

    expect(mockedUpdateDoc.mock.calls[0][1].note).toBe("__deleteField__");
    expect(mockedUpdateDoc.mock.calls[1][1]).not.toHaveProperty("note");
  });

  it("acepta la cuenta y la categoría archivadas que ya tenía, aunque el formulario las envíe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill({ defaultAccountId: "acc-1" }) });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue({ ...expenseCategory("cat-expense"), archivedAt: new Date("2026-01-01") });
    mockedGetAccount.mockResolvedValue({ id: "acc-1", currency: "COP", archivedAt: new Date("2026-01-01") });

    await updateBill("space-1", "bill-1", { name: "Arriendo 2", categoryId: "cat-expense", defaultAccountId: "acc-1" });

    expect(mockedUpdateDoc.mock.calls[0][1]).toMatchObject({ name: "Arriendo 2" });
  });

  it("al elegir otra cuenta archivada dice cuál es", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill({ defaultAccountId: "acc-1" }) });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue({ id: "acc-2", name: "Nequi", currency: "COP", archivedAt: new Date("2026-01-01") });

    const attempt = updateBill("space-1", "bill-1", { categoryId: "cat-expense", defaultAccountId: "acc-2" });

    await expect(attempt).rejects.toBeInstanceOf(ArchivedBillReferenceError);
    await expect(attempt).rejects.toThrow("La cuenta Nequi está archivada. Edita el pago y elige otra.");
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("rechaza seleccionar explícitamente una categoría archivada", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue({
      id: "cat-otra",
      type: "expense",
      archivedAt: new Date("2026-01-01"),
    });

    await expect(
      updateBill("space-1", "bill-1", { categoryId: "cat-otra" })
    ).rejects.toThrow(/archivada/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it.each([
    [{ frequency: "weekly" as const, interval: 1, weekday: 2, dayOfMonth: undefined, startsAt: new Date("2026-08-04") }, { frequency: "weekly", interval: 1, weekday: 2, startsAt: new Date("2026-08-04") }],
    [null, null],
  ])("al editar guarda la repetición sin campos vacíos y permite quitarla", async (recurrence, expected) => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    await updateBill("space-1", "bill-1", { recurrence });
    expect(mockedUpdateDoc.mock.calls[0][1].recurrence).toStrictEqual(expected);
  });

  it("no toca la repetición si no cambia", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    await updateBill("space-1", "bill-1", { note: "x" });
    expect(mockedUpdateDoc.mock.calls[0][1]).not.toHaveProperty("recurrence");
  });

  it("avisa si el servidor no confirma el cambio a tiempo", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedUpdateDoc.mockReturnValue(new Promise(() => {}));
    jest.useFakeTimers();
    try {
      const result = expect(updateBill("space-1", "bill-1", { name: "x" })).rejects.toBeInstanceOf(UnconfirmedWriteError);
      await jest.advanceTimersByTimeAsync(15_000);
      await result;
    } finally {
      jest.useRealTimers();
    }
  });

  it("puede desactivar la obligación (active: false)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingBill() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));

    const result = await updateBill("space-1", "bill-1", { active: false });

    expect(result.id).toBe("bill-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ active: false });
  });
});
