import { doc, getDoc } from "firebase/firestore";
import { getCutoverFlag } from "./cutoverFlagsRepository";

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

describe("getCutoverFlag", () => {
  it("devuelve null cuando el usuario no tiene documento (caso normal: sigue en v1)", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    const flag = await getCutoverFlag("u1");

    expect(flag).toBeNull();
  });

  it("mapea el documento cuando existe", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "u1",
      data: () => ({ uid: "u1", schemaVersion: 2 }),
    });

    const flag = await getCutoverFlag("u1");

    expect(flag).toEqual({ uid: "u1", schemaVersion: 2, activatedAt: undefined });
  });
});
