import { collection, doc, getDoc, getDocsFromServer, query, setDoc, updateDoc } from "firebase/firestore";
import {
  createRecurringRule,
  getRecurringRule,
  listRecurringRules,
  updateRecurringRule,
} from "./recurringRulesRepository";
import { UnconfirmedWriteError } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn((_parent, ...path) => ({ __type: "doc", id: path.at(-1) ?? "auto-id" })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  setDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocsFromServer: jest.fn(),
  updateDoc: jest.fn(),
}));

jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));

const mockedSetDoc = setDoc as jest.Mock;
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
  mockedSetDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
  mockedUpdateDoc.mockReset();
  mockedGetSpace.mockReset();
  mockedGetAccount.mockReset();
  mockedGetSpaceCategory.mockReset();
});

const validRecurrence = {
  frequency: "monthly" as const,
  interval: 1,
  dayOfMonth: 5,
  startsAt: new Date("2026-08-05"),
  endsAt: null,
  count: null,
};

const validInput = {
  type: "expense" as const,
  amountMinor: 50_000,
  currency: "COP",
  categoryId: "cat-expense",
  accountId: "acc-1",
  recurrence: validRecurrence,
  timezone: "America/Bogota",
};

describe("listRecurringRules", () => {
  it("mapea los documentos a RecurringRule[]", async () => {
    const now = new Date();
    mockedGetDocs.mockResolvedValue({
      docs: [
        {
          id: "rule-1",
          data: () => ({
            type: "expense",
            amountMinor: 50_000,
            currency: "COP",
            categoryId: "cat-expense",
            accountId: "acc-1",
            recurrence: validRecurrence,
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

    const rules = await listRecurringRules("space-1");

    expect(rules).toHaveLength(1);
    expect(rules[0].id).toBe("rule-1");
  });
});

it("un guardado que no responde deja de esperar y el reintento usa el mismo documento", async () => {
  jest.useFakeTimers();
  mockedGetSpace.mockResolvedValue(SPACE_COP);
  mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
  mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));
  mockedSetDoc.mockReturnValueOnce(new Promise(() => {}));
  const input = { ...validInput, attempt: {} };
  const first = createRecurringRule("space-1", "u1", input).catch((error: unknown) => error);
  await jest.advanceTimersByTimeAsync(15_000);
  await expect(first).resolves.toBeInstanceOf(UnconfirmedWriteError);
  await createRecurringRule("space-1", "u1", input);
  const [[firstRef, saved], [retryRef, retried]] = mockedSetDoc.mock.calls;
  expect(retryRef.id).toBe(firstRef.id);
  expect(retried.createdAt).toBe(saved.createdAt);
  expect(saved).not.toHaveProperty("attempt");
  jest.useRealTimers();
});

describe("getRecurringRule", () => {
  it("lanza si la regla no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getRecurringRule("space-1", "rule-missing")).rejects.toThrow(
      "Regla recurrente no encontrada: rule-missing"
    );
  });
});

describe("createRecurringRule", () => {
  it("rechaza un monto no seguro antes de escribir", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));

    await expect(
      createRecurringRule("space-1", "u1", { ...validInput, amountMinor: 0 })
    ).rejects.toThrow(/Monto inválido/);
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("rechaza una categoría cuyo tipo no corresponde al de la regla", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(incomeCategory("cat-income"));
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));

    await expect(
      createRecurringRule("space-1", "u1", { ...validInput, categoryId: "cat-income" })
    ).rejects.toThrow(/no corresponde al tipo de regla/);
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("rechaza una cuenta archivada", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue({ id: "acc-1", currency: "COP", archivedAt: new Date("2026-01-01") });

    await expect(createRecurringRule("space-1", "u1", validInput)).rejects.toThrow(/archivada/);
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("crea la regla activa con los datos provistos", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));

    const rule = await createRecurringRule("space-1", "u1", validInput);

    expect(rule.id).toBe("auto-id");
    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
    const payload = mockedSetDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ type: "expense", active: true, createdBy: "u1", schemaVersion: 2 });
  });
});

describe("updateRecurringRule", () => {
  const existingRule = (overrides: Record<string, unknown> = {}) => ({
    id: "rule-1",
    data: () => ({
      type: "expense",
      amountMinor: 50_000,
      currency: "COP",
      categoryId: "cat-expense",
      accountId: "acc-1",
      recurrence: validRecurrence,
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: new Date("2026-08-01"),
      updatedAt: new Date("2026-08-01"),
      schemaVersion: 2,
      ...overrides,
    }),
  });

  it("lanza si la regla no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(updateRecurringRule("space-1", "rule-missing", { note: "x" })).rejects.toThrow(
      "Regla recurrente no encontrada: rule-missing"
    );
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("permite editar note sin tocar accountId/categoryId (selección conservada)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingRule() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue({ id: "acc-1", currency: "COP", archivedAt: new Date("2026-01-01") });

    const result = await updateRecurringRule("space-1", "rule-1", { note: "Nueva nota" });

    expect(result.id).toBe("rule-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ note: "Nueva nota" });
  });

  it("rechaza seleccionar explícitamente una cuenta archivada", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingRule() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue({ id: "acc-2", currency: "COP", archivedAt: new Date("2026-01-01") });

    await expect(
      updateRecurringRule("space-1", "rule-1", { accountId: "acc-2" })
    ).rejects.toThrow(/archivada/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("puede desactivar la regla (active: false)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingRule() });
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory("cat-expense"));
    mockedGetAccount.mockResolvedValue(activeAccount("acc-1"));

    const result = await updateRecurringRule("space-1", "rule-1", { active: false });

    expect(result.id).toBe("rule-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ active: false });
  });
});
