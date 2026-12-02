import { FirebaseError } from "firebase/app";
import { collection, doc, getDoc, getDocFromServer, getDocs, getDocsFromServer, runTransaction } from "firebase/firestore";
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
  getDocFromServer: jest.fn(),
  getDocs: jest.fn(),
  getDocsFromServer: jest.fn(),
  runTransaction: jest.fn(),
}));

const mockedDoc = doc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocFromServer = getDocFromServer as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;
const mockedGetDocsFromServer = getDocsFromServer as jest.Mock;
const mockedRunTransaction = runTransaction as jest.Mock;

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  mockedDoc.mockReset().mockReturnValue({ __type: "doc" });
  mockedGetDoc.mockReset();
  mockedGetDocFromServer.mockReset();
  mockedGetDocs.mockReset();
  mockedGetDocsFromServer.mockReset();
  mockedRunTransaction.mockReset();
});

const snapshot = (id: string, data: object) => ({ id, data: () => data, exists: () => true });
const spaceData = {
  name: "Personal",
  type: "personal",
  ownerId: "u1",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
};
const owner = { role: "owner" };

describe("ensurePersonalSpace", () => {
  it("conserva el ID anterior tras verificar espacio y membresía, aunque Hogar aparezca primero", async () => {
    mockedGetDocsFromServer.mockResolvedValue({
      docs: [snapshot("hogar", owner), snapshot("space-existing", owner)],
    });
    mockedGetDocFromServer
      .mockResolvedValueOnce(snapshot("hogar", { ...spaceData, type: "household" }))
      .mockResolvedValueOnce(snapshot("space-existing", spaceData))
      .mockResolvedValueOnce(snapshot("u1", owner));

    await expect(ensurePersonalSpace("u1", "Juan")).resolves.toBe("space-existing");
    expect(mockedRunTransaction).not.toHaveBeenCalled();
  });

  it("rechaza varios Personales en lugar de seleccionar uno o escribir", async () => {
    mockedGetDocsFromServer.mockResolvedValue({
      docs: [snapshot("a", owner), snapshot("b", owner)],
    });
    mockedGetDocFromServer
      .mockResolvedValueOnce(snapshot("a", spaceData))
      .mockResolvedValueOnce(snapshot("b", spaceData))
      .mockResolvedValue(snapshot("u1", owner));

    await expect(ensurePersonalSpace("u1", "Juan")).rejects.toThrow("varios espacios Personales");
    expect(mockedRunTransaction).not.toHaveBeenCalled();
  });

  it("no interpreta un error de lectura del servidor como ausencia", async () => {
    const offline = new Error("unavailable");
    mockedGetDocsFromServer.mockRejectedValue(offline);
    await expect(ensurePersonalSpace("u1", "Juan")).rejects.toBe(offline);
    expect(mockedRunTransaction).not.toHaveBeenCalled();
  });

  it("rechaza una membresía inconsistente sin intentar crear", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [snapshot("a", owner)] });
    mockedGetDocFromServer
      .mockResolvedValueOnce(snapshot("a", spaceData))
      .mockResolvedValueOnce(snapshot("u1", { role: "viewer" }));
    await expect(ensurePersonalSpace("u1", "Juan")).rejects.toThrow("membresía de propietario");
    expect(mockedRunTransaction).not.toHaveBeenCalled();
  });

  it("verifica el Personal que apareció después de consultar el índice", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });
    const get = jest.fn().mockResolvedValue(snapshot("personal_u1", owner));
    const set = jest.fn();
    mockedRunTransaction.mockImplementation((_db, callback) => callback({ get, set }));
    mockedGetDocFromServer
      .mockResolvedValueOnce(snapshot("personal_u1", spaceData))
      .mockResolvedValueOnce(snapshot("u1", owner));

    await expect(ensurePersonalSpace("u1", "Juan")).resolves.toBe("personal_u1");
    expect(mockedGetDocFromServer).toHaveBeenCalledTimes(2);
    expect(set).not.toHaveBeenCalled();
  });

  it("propaga una escritura denegada si el servidor no confirma un ganador", async () => {
    const denied = new FirebaseError("permission-denied", "denegado");
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });
    mockedRunTransaction.mockRejectedValue(denied);
    mockedGetDocFromServer.mockResolvedValue({ exists: () => false });

    await expect(ensurePersonalSpace("u1", "Juan")).rejects.toBe(denied);
    expect(mockedGetDocFromServer).toHaveBeenCalledTimes(1);
  });

  it("crea espacio + membresía + índice en la misma transacción si falta el índice determinista", async () => {
    mockedGetDocsFromServer.mockResolvedValue({ docs: [] });
    mockedDoc.mockImplementation((_db, ...segments) => segments.join("/"));
    const get = jest.fn().mockResolvedValue({ exists: () => false });
    const set = jest.fn();
    mockedRunTransaction.mockImplementation((_db, callback) => callback({ get, set }));

    await expect(ensurePersonalSpace("u1", "Juan")).resolves.toBe("personal_u1");
    expect(get).toHaveBeenCalledWith("users/u1/spaceRefs/personal_u1");
    expect(set.mock.calls.map(([path]) => path)).toEqual([
      "spaces/personal_u1",
      "spaces/personal_u1/members/u1",
      "users/u1/spaceRefs/personal_u1",
    ]);

    const [spaceCall, memberCall, refCall] = set.mock.calls;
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
