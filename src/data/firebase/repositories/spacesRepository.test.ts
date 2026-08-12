import { collection, doc, getDoc, getDocs, writeBatch } from "firebase/firestore";
import { ensurePersonalSpace, getSpace, listUserSpaceRefs } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  // `Timestamp` real se preserva: src/utils.toDate() (usado por el
  // converter de Space) hace `value instanceof Timestamp`, y un mock vacío
  // deja `Timestamp` undefined, rompiendo ese chequeo en tiempo de prueba.
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  writeBatch: jest.fn(),
}));

const mockedDoc = doc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;
const mockedWriteBatch = writeBatch as jest.Mock;

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  mockedDoc.mockReset().mockReturnValue({ __type: "doc" });
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
  mockedWriteBatch.mockReset();
});

describe("ensurePersonalSpace", () => {
  it("no crea un espacio nuevo si el usuario ya tiene uno (idempotente)", async () => {
    mockedGetDocs.mockResolvedValue({
      empty: false,
      docs: [{ id: "space-existing" }],
    });

    const spaceId = await ensurePersonalSpace("u1", "Juan");

    expect(spaceId).toBe("space-existing");
    expect(mockedWriteBatch).not.toHaveBeenCalled();
  });

  it("crea espacio + membresía + spaceRef en un solo batch atómico cuando no existe ninguno", async () => {
    mockedGetDocs.mockResolvedValue({ empty: true, docs: [] });
    mockedDoc.mockReturnValue({ id: "space-new" });
    const batchSet = jest.fn();
    const batchCommit = jest.fn().mockResolvedValue(undefined);
    mockedWriteBatch.mockReturnValue({ set: batchSet, commit: batchCommit });

    const spaceId = await ensurePersonalSpace("u1", "Juan");

    expect(spaceId).toBe("space-new");
    expect(batchSet).toHaveBeenCalledTimes(3);
    expect(batchCommit).toHaveBeenCalledTimes(1);

    const [spaceCall, memberCall, refCall] = batchSet.mock.calls;
    expect(spaceCall[1]).toMatchObject({
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      ownerId: "u1",
      schemaVersion: 2,
    });
    expect(typeof spaceCall[1].timezone).toBe("string");
    expect(memberCall[1]).toMatchObject({
      role: "owner",
      displayNameSnapshot: "Juan",
    });
    expect(refCall[1]).toEqual({ role: "owner" });
  });
});

describe("getSpace", () => {
  it("lanza un error legible si el espacio no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getSpace("missing")).rejects.toThrow(
      "Espacio no encontrado: missing"
    );
  });

  it("convierte el documento cuando existe", async () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "space-1",
      data: () => ({
        name: "Personal",
        type: "personal",
        baseCurrency: "COP",
        timezone: "America/Bogota",
        ownerId: "u1",
        createdAt,
        updatedAt: createdAt,
        schemaVersion: 2,
      }),
    });

    const space = await getSpace("space-1");

    expect(space.id).toBe("space-1");
    expect(space.baseCurrency).toBe("COP");
  });
});

describe("listUserSpaceRefs", () => {
  it("mapea los documentos de spaceRefs a SpaceRef[]", async () => {
    mockedGetDocs.mockResolvedValue({
      empty: false,
      docs: [{ id: "space-1", data: () => ({ role: "owner" }) }],
    });

    const refs = await listUserSpaceRefs("u1");

    expect(refs).toEqual([{ spaceId: "space-1", role: "owner" }]);
  });
});
