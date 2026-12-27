import {
  collection,
  doc,
  getDoc,
  getDocsFromServer,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { validateBudgetInvariants } from "../../../features/budgets/budgetInvariants";
import {
  createBudget,
  getBudget,
  listBudgets,
  updateBudget,
} from "./budgetsRepository";
import { UnconfirmedWriteError } from "../documentAccess";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn((...path) => ({ __type: "doc", path })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(() => ({ __type: "orderBy" })),
  getDoc: jest.fn(),
  getDocsFromServer: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
}));

jest.mock("../../../features/budgets/budgetInvariants", () => {
  const actual = jest.requireActual("../../../features/budgets/budgetInvariants");
  return { ...actual, validateBudgetInvariants: jest.fn(actual.validateBudgetInvariants) };
});
jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./spaceCategoriesRepository", () => ({ getSpaceCategory: jest.fn() }));

const actualValidateBudgetInvariants = jest.requireActual(
  "../../../features/budgets/budgetInvariants"
).validateBudgetInvariants;
const mockedValidateBudgetInvariants = validateBudgetInvariants as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocsFromServer = getDocsFromServer as jest.Mock;
const mockedSetDoc = setDoc as jest.Mock;
const mockedUpdateDoc = updateDoc as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;

const SPACE_COP = { id: "space-1", baseCurrency: "COP" };
const expenseCategory = { id: "cat-1", type: "expense", archivedAt: null };
const NOW = new Date("2026-08-01T00:00:00.000Z");

const validInput = {
  periodKey: "2026-08",
  scope: "total" as const,
  limitMinor: 500_000,
  currency: "COP",
};

const budgetSnapshot = (overrides: Record<string, unknown> = {}) => ({
  id: "2026-08_total",
  exists: () => true,
  data: () => ({
    ...validInput,
    repeatsMonthly: false,
    createdBy: "u1",
    createdAt: NOW,
    updatedAt: NOW,
    schemaVersion: 2,
    ...overrides,
  }),
});

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  (doc as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  (orderBy as jest.Mock).mockClear();
  mockedGetDoc.mockReset();
  mockedGetDocsFromServer.mockReset();
  mockedSetDoc.mockReset();
  mockedUpdateDoc.mockReset();
  mockedGetSpace.mockReset();
  mockedGetSpaceCategory.mockReset();
  mockedValidateBudgetInvariants.mockReset();
  mockedValidateBudgetInvariants.mockImplementation(actualValidateBudgetInvariants);
});

describe("createBudget", () => {
  it("arma el id determinista para scope total", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    const created = await createBudget("space-1", "u1", validInput);

    expect(created.id).toBe("2026-08_total");
    expect(doc).toHaveBeenCalledWith(
      {},
      "spaces",
      "space-1",
      "budgets",
      "2026-08_total"
    );
    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
  });

  it("guarda repeatsMonthly en false, que las reglas exigen al crear", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await createBudget("space-1", "u1", validInput);

    expect(mockedSetDoc.mock.calls[0][1]).toMatchObject({ repeatsMonthly: false });
  });

  it("arma el id determinista para scope category", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue(expenseCategory);
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    const created = await createBudget("space-1", "u1", {
      ...validInput,
      scope: "category",
      categoryId: "cat-1",
    });

    expect(created.id).toBe("2026-08_category_cat-1");
    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
  });

  it("lanza si el id determinista ya existe sin llamar setDoc", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetDoc.mockResolvedValue({ exists: () => true });

    await expect(createBudget("space-1", "u1", validInput)).rejects.toThrow(
      'Ya existe un presupuesto para el periodo "2026-08" y este alcance.'
    );
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("al reintentar reconoce su propio presupuesto y conserva la fecha de creación", async () => {
    jest.useFakeTimers();
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetDoc.mockResolvedValueOnce({ exists: () => false });
    mockedSetDoc.mockReturnValueOnce(new Promise(() => {}));
    const input = { ...validInput, attempt: {} };
    const first = createBudget("space-1", "u1", input).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(first).resolves.toBeInstanceOf(UnconfirmedWriteError);

    const saved = mockedSetDoc.mock.calls[0][1];
    expect(saved).not.toHaveProperty("attempt");
    mockedGetDoc.mockResolvedValueOnce(budgetSnapshot(saved));
    await createBudget("space-1", "u1", { ...input, limitMinor: 600_000 });
    expect(mockedSetDoc.mock.calls[1][1]).toMatchObject({ limitMinor: 600_000, createdAt: saved.createdAt });
    jest.useRealTimers();
  });

  it.each([
    ["otra persona", { createdBy: "u2" }],
    ["otro intento", { createdAt: new Date("2026-08-02") }],
  ])("un reintento no pisa el presupuesto creado por %s", async (_label, other) => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetDoc.mockResolvedValue(budgetSnapshot(other));
    await expect(createBudget("space-1", "u1", { ...validInput, attempt: { createdAt: NOW } })).rejects.toThrow(/Ya existe un presupuesto/);
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("propaga el error si validateBudgetInvariants falla", async () => {
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedValidateBudgetInvariants.mockImplementation(() => {
      throw new Error("Fallo de invariantes");
    });

    await expect(createBudget("space-1", "u1", validInput)).rejects.toThrow(
      "Fallo de invariantes"
    );
    expect(mockedGetDoc).not.toHaveBeenCalled();
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });
});

describe("updateBudget", () => {
  it("lanza si el documento no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(
      updateBudget("space-1", "missing", { limitMinor: 600_000 })
    ).rejects.toThrow("Presupuesto no encontrado: missing");
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it.each([false, true])("solo manda el límite y updatedAt en el patch (repeatsMonthly guardado: %s)", async (repeatsMonthly) => {
    mockedGetDoc.mockResolvedValue(budgetSnapshot({ repeatsMonthly }));
    mockedGetSpace.mockResolvedValue(SPACE_COP);

    await updateBudget("space-1", "2026-08_total", { limitMinor: 600_000 });

    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(Object.keys(payload).sort()).toEqual(["limitMinor", "updatedAt"]);
    expect(payload.limitMinor).toBe(600_000);
    expect(payload.updatedAt).toBeInstanceOf(Date);
  });

  it("a los 15 s sin respuesta avisa de que el cambio no está confirmado", async () => {
    jest.useFakeTimers();
    mockedGetDoc.mockResolvedValue(budgetSnapshot());
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedUpdateDoc.mockReturnValueOnce(new Promise(() => {}));
    const result = updateBudget("space-1", "2026-08_total", { limitMinor: 1 }).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(result).resolves.toBeInstanceOf(UnconfirmedWriteError);
    jest.useRealTimers();
  });

  it("permite editar un presupuesto de categoría aunque esa categoría se haya archivado después de crearlo", async () => {
    mockedGetDoc.mockResolvedValue(
      budgetSnapshot({ scope: "category", categoryId: "cat-1" })
    );
    mockedGetSpace.mockResolvedValue(SPACE_COP);
    mockedGetSpaceCategory.mockResolvedValue({
      id: "cat-1",
      type: "expense",
      archivedAt: new Date("2026-08-05"),
    });

    await expect(
      updateBudget("space-1", "2026-08_category_cat-1", { limitMinor: 700_000 })
    ).resolves.toEqual({ id: "2026-08_category_cat-1" });
    expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
  });
});

describe("listBudgets/getBudget", () => {
  it("listBudgets mapea documentos vía converter y ordena periodKey desc", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [budgetSnapshot()] });

    const budgets = await listBudgets("space-1");

    expect(orderBy).toHaveBeenCalledWith("periodKey", "desc");
    expect(budgets).toEqual([
      {
        id: "2026-08_total",
        ...validInput,
        repeatsMonthly: false,
        createdBy: "u1",
        createdAt: NOW,
        updatedAt: NOW,
        schemaVersion: 2,
      },
    ]);
  });

  it("getBudget mapea el documento vía converter", async () => {
    mockedGetDoc.mockResolvedValue(
      budgetSnapshot({ scope: "category", categoryId: "cat-1" })
    );

    const result = await getBudget("space-1", "2026-08_category_cat-1");

    expect(result).toMatchObject({
      id: "2026-08_total",
      periodKey: "2026-08",
      scope: "category",
      categoryId: "cat-1",
    });
  });
});
