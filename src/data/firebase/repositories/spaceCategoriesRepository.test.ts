import { collection, doc, getDoc, getDocs, query } from "firebase/firestore";
import { getSpaceCategory, listSpaceCategories } from "./spaceCategoriesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
}));

const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;

beforeEach(() => {
  (doc as jest.Mock).mockClear();
  (collection as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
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
    mockedGetDocs.mockResolvedValue({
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
