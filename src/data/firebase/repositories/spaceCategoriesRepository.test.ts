import { doc, getDoc } from "firebase/firestore";
import { getSpaceCategory } from "./spaceCategoriesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  doc: jest.fn(() => ({ __type: "doc" })),
  getDoc: jest.fn(),
}));

const mockedGetDoc = getDoc as jest.Mock;

beforeEach(() => {
  (doc as jest.Mock).mockClear();
  mockedGetDoc.mockReset();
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
