import { collection, doc, getDoc, getDocsFromServer, query, setDoc } from "firebase/firestore";
import { UnconfirmedWriteError } from "../documentAccess";
import { createSpaceCategory, getSpaceCategory, listSpaceCategories } from "./spaceCategoriesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn((...path) => ({ id: path.length === 1 ? "cat-new" : path[path.length - 1] })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  getDoc: jest.fn(),
  getDocsFromServer: jest.fn(),
  setDoc: jest.fn(),
}));

const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocsFromServer = getDocsFromServer as jest.Mock;

beforeEach(() => {
  (doc as jest.Mock).mockClear();
  (collection as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedGetDoc.mockReset();
  mockedGetDocsFromServer.mockReset();
});

describe("getSpaceCategory", () => {
  it("lanza si la categoría no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getSpaceCategory("space-1", "cat-missing")).rejects.toThrow(
      "Categoría no encontrada: cat-missing"
    );
  });

  it("mapea la categoría cuando existe", async () => {
    const now = new Date();
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "cat-1",
      data: () => ({
        name: "Mercado",
        type: "expense",
        icon: "cart",
        color: "#37CAA0",
        createdBy: "u1",
        createdAt: now,
        updatedAt: now,
        schemaVersion: 2,
      }),
    });

    const category = await getSpaceCategory("space-1", "cat-1");

    expect(category.id).toBe("cat-1");
    expect(category.type).toBe("expense");
  });
});

describe("listSpaceCategories", () => {
  it("mapea los documentos a SpaceCategory[]", async () => {
    const now = new Date();
    mockedGetDocsFromServer.mockResolvedValue({
      docs: [
        {
          id: "cat-1",
          data: () => ({
            name: "Mercado",
            type: "expense",
            icon: "cart",
            color: "#37CAA0",
            createdBy: "u1",
            createdAt: now,
            updatedAt: now,
            schemaVersion: 2,
          }),
        },
      ],
    });

    const categories = await listSpaceCategories("space-1");

    expect(categories).toHaveLength(1);
    expect(categories[0].id).toBe("cat-1");
  });
});

describe("createSpaceCategory", () => {
  it("reintentar escribe el mismo documento, sin guardar el intento", async () => {
    const attempt = {};
    const input = { name: "Mercado", type: "expense" as const, icon: "cart", color: "#37CAA0", attempt };
    const first = await createSpaceCategory("space-1", "u1", input);
    const second = await createSpaceCategory("space-1", "u1", input);
    expect(second.id).toBe(first.id);
    const [[, stored], [, again]] = (setDoc as jest.Mock).mock.calls;
    expect(again.createdAt).toBe(stored.createdAt);
    expect(stored).not.toHaveProperty("attempt");
  });

  it("sin intento propio, repetir un nombre sin confirmar no crea otra; al llegar la respuesta se olvida", async () => {
    jest.useFakeTimers();
    let nextId = 1;
    (doc as jest.Mock).mockImplementation((...path) => ({ id: path.length === 1 ? `cat-${nextId++}` : path[path.length - 1] }));
    let arrive!: () => void;
    (setDoc as jest.Mock).mockReset().mockResolvedValue(undefined)
      .mockReturnValueOnce(new Promise<void>((resolve) => { arrive = resolve; }));
    const input = { name: "Mercado", type: "expense" as const, icon: "cart", color: "#37CAA0" };

    const lost = createSpaceCategory("space-1", "u1", input).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    expect(await lost).toBeInstanceOf(UnconfirmedWriteError);
    expect((await createSpaceCategory("space-1", "u1", { ...input, name: " mercado " })).id).toBe("cat-1");
    expect((await createSpaceCategory("space-1", "u1", { ...input, name: "Bus" })).id).toBe("cat-2");

    arrive();
    await jest.advanceTimersByTimeAsync(0);
    expect((await createSpaceCategory("space-1", "u1", input)).id).toBe("cat-3");
    jest.useRealTimers();
  });
});
