import { deleteDoc, getDoc, getDocsFromServer, orderBy, setDoc, updateDoc } from "firebase/firestore";
import { createGoal, deleteGoal, listGoals, setGoalStatus, updateGoal } from "./goalsRepository";
import { UnconfirmedWriteError } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getSpace } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));
jest.mock("firebase/firestore", () => ({ ...jest.requireActual("firebase/firestore"), collection: jest.fn(() => ({ kind: "collection" })), doc: jest.fn((...path) => path.length === 1 ? { id: "goal-new" } : ({ id: path[path.length - 1], path })), query: jest.fn((ref) => ref), orderBy: jest.fn(), getDoc: jest.fn(), getDocsFromServer: jest.fn(), setDoc: jest.fn(), updateDoc: jest.fn(), deleteDoc: jest.fn() }));
jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));

const mockedGetDoc = getDoc as jest.Mock; const mockedGetDocsFromServer = getDocsFromServer as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock; const mockedGetAccount = getAccount as jest.Mock;
const goalSnapshot = (overrides: Record<string, unknown> = {}) => ({ id: "goal-1", exists: () => true, data: () => ({ name: "Viaje", targetAmountMinor: 100, currency: "COP", icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01"), schemaVersion: 2, ...overrides }) });
const input = { name: "Viaje", targetAmountMinor: 100, currency: "COP" as const, icon: "flight", color: "#37CAA0" };

beforeEach(() => { jest.clearAllMocks(); mockedGetSpace.mockResolvedValue({ baseCurrency: "COP" }); mockedGetAccount.mockResolvedValue({ archivedAt: null }); });

describe("goalsRepository", () => {
  it("crea con id autogenerado y status active", async () => {
    const result = await createGoal("space-1", "u1", input);
    expect(result.id).toBe("goal-new");
    expect(setDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ ...input, status: "active", createdBy: "u1", schemaVersion: 2 }));
  });
  it("resuelve y valida la cuenta vinculada", async () => {
    await createGoal("space-1", "u1", { ...input, linkedAccountId: "acc-1" });
    expect(mockedGetAccount).toHaveBeenCalledWith("space-1", "acc-1");
  });
  it("actualiza campos editables y conserva una cuenta archivada sin cambio", async () => {
    mockedGetDoc.mockResolvedValue(goalSnapshot({ linkedAccountId: "acc-1" }));
    mockedGetAccount.mockResolvedValue({ archivedAt: new Date() });
    await expect(updateGoal("space-1", "goal-1", { name: "Casa" })).resolves.toEqual({ id: "goal-1" });
    expect(updateDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ name: "Casa", updatedAt: expect.any(Date) }));
  });
  it("acepta una transición válida y rechaza una inválida", async () => {
    mockedGetDoc.mockResolvedValueOnce(goalSnapshot());
    await setGoalStatus("space-1", "goal-1", "paused");
    expect(updateDoc).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: "paused" }));
    mockedGetDoc.mockResolvedValueOnce(goalSnapshot({ status: "archived" }));
    await expect(setGoalStatus("space-1", "goal-1", "active")).rejects.toThrow(/No se puede cambiar/);
  });
  it("borra solo el documento de la meta", async () => { await deleteGoal("space-1", "goal-1"); expect(deleteDoc).toHaveBeenCalledTimes(1); });
  it("reintentar crea la misma meta, sin guardar el intento", async () => {
    const attempt = {};
    await createGoal("space-1", "u1", { ...input, attempt });
    await createGoal("space-1", "u1", { ...input, attempt });
    const [[firstRef, first], [secondRef, second]] = (setDoc as jest.Mock).mock.calls;
    expect(secondRef.id).toBe(firstRef.id);
    expect(second.createdAt).toBe(first.createdAt);
    expect(first).not.toHaveProperty("attempt");
  });
  it("borrar sin red avisa a los 15 s en lugar de esperar para siempre", async () => {
    jest.useFakeTimers();
    (deleteDoc as jest.Mock).mockReturnValueOnce(new Promise(() => {}));
    const result = deleteGoal("space-1", "goal-1").catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    expect(await result).toBeInstanceOf(UnconfirmedWriteError);
    jest.useRealTimers();
  });
  it("lista por createdAt descendente", async () => { mockedGetDocsFromServer.mockResolvedValue({ docs: [goalSnapshot()] }); await expect(listGoals("space-1")).resolves.toHaveLength(1); expect(orderBy).toHaveBeenCalledWith("createdAt", "desc"); });
  it("lanza al actualizar una meta inexistente", async () => { mockedGetDoc.mockResolvedValue({ exists: () => false }); await expect(updateGoal("space-1", "missing", { name: "X" })).rejects.toThrow("Meta no encontrada: missing"); });
});
