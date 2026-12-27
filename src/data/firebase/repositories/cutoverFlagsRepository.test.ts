import { doc, getDoc, getDocFromServer, setDoc } from "firebase/firestore";
import { ensureCutoverFlag, getCutoverFlag, getCutoverFlagFromServer } from "./cutoverFlagsRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  doc: jest.fn(() => ({ __type: "doc" })),
  getDoc: jest.fn(),
  getDocFromServer: jest.fn(),
  setDoc: jest.fn(),
}));

const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocFromServer = getDocFromServer as jest.Mock;
const mockedSetDoc = setDoc as jest.Mock;

beforeEach(() => {
  (doc as jest.Mock).mockClear();
  mockedGetDoc.mockReset();
  mockedGetDocFromServer.mockReset();
  mockedSetDoc.mockReset().mockResolvedValue(undefined);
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

describe("getCutoverFlagFromServer", () => {
  it("no usa un v2 cacheado si el servidor falla o devuelve un rollback", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ uid: "u1", schemaVersion: 2 }),
    });
    const offline = new Error("unavailable");
    mockedGetDocFromServer.mockRejectedValueOnce(offline).mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ uid: "u1", schemaVersion: 1 }),
    });

    await expect(getCutoverFlagFromServer("u1")).rejects.toBe(offline);
    await expect(getCutoverFlagFromServer("u1")).resolves.toMatchObject({ schemaVersion: 1 });
    expect(doc).toHaveBeenCalledWith({}, "cutoverFlags", "u1");
    expect(mockedGetDocFromServer).toHaveBeenCalledTimes(2);
    expect(mockedGetDoc).not.toHaveBeenCalled();
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("devuelve null solo tras confirmar que el documento no existe en el servidor", async () => {
    mockedGetDocFromServer.mockResolvedValue({ exists: () => false });
    await expect(getCutoverFlagFromServer("u1")).resolves.toBeNull();
  });
});

describe("ensureCutoverFlag (S-INS.3)", () => {
  it("no escribe nada si el usuario ya tiene un flag (idempotente)", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "u1",
      data: () => ({ uid: "u1", schemaVersion: 1 }),
    });

    const flag = await ensureCutoverFlag("u1");

    expect(mockedSetDoc).not.toHaveBeenCalled();
    expect(flag).toEqual({ uid: "u1", schemaVersion: 1, activatedAt: undefined });
  });

  it("crea el flag en schemaVersion 2 si el usuario todavía no tiene ninguno", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    const flag = await ensureCutoverFlag("u1");

    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
    const [, payload] = mockedSetDoc.mock.calls[0];
    expect(payload).toEqual({ uid: "u1", schemaVersion: 2, activatedAt: expect.any(Date) });
    expect(flag).toEqual(payload);
  });
});
