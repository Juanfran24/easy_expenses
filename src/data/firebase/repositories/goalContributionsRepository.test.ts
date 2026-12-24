import { collection, doc, getDocFromServer, getDocsFromServer, runTransaction, where } from "firebase/firestore";
import { GoalContributionAlreadySavedError } from "../../../features/goals/goalInvariants";
import { UnconfirmedWriteError } from "../documentAccess";
import { contributeToGoal, getGoalContributionByTransaction, listGoalContributions, undoGoalContribution } from "./goalContributionsRepository";
import { getAccount } from "./accountsRepository";
import { getGoal } from "./goalsRepository";
import { getSpace } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));
jest.mock("firebase/firestore", () => ({ ...jest.requireActual("firebase/firestore"), collection: jest.fn(() => ({ kind: "collection" })), doc: jest.fn((...args) => args.length === 1 ? { id: "auto-id" } : { path: args }), query: jest.fn((ref) => ref), orderBy: jest.fn(), where: jest.fn(), limit: jest.fn(), serverTimestamp: jest.fn(() => "__serverTimestamp__"), getDocFromServer: jest.fn(), getDocsFromServer: jest.fn(), runTransaction: jest.fn() }));
jest.mock("./goalsRepository", () => ({ getGoal: jest.fn() }));
jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));

const mockedGetGoal = getGoal as jest.Mock; const mockedGetSpace = getSpace as jest.Mock; const mockedGetAccount = getAccount as jest.Mock; const mockedGetDocs = getDocsFromServer as jest.Mock; const mockedRunTransaction = runTransaction as jest.Mock;
const goal = (overrides: Record<string, unknown> = {}) => ({ id: "goal-1", name: "Viaje", targetAmountMinor: 100, currency: "COP", linkedAccountId: "destination", icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2, ...overrides });
const write = { set: jest.fn(), update: jest.fn() };

beforeEach(() => { jest.clearAllMocks(); mockedGetGoal.mockResolvedValue(goal()); mockedGetSpace.mockResolvedValue({ baseCurrency: "COP" }); mockedGetAccount.mockImplementation((_spaceId, id) => Promise.resolve({ id, currency: "COP", archivedAt: null })); mockedGetDocs.mockResolvedValue({ docs: [] }); mockedRunTransaction.mockImplementation(async (_database, update) => update(write)); let next = 0; (doc as jest.Mock).mockImplementation((...args) => args.length === 1 ? { id: next++ === 0 ? "contribution-new" : "tx-new" } : { id: args.at(-1), path: args }); });

describe("contributeToGoal", () => {
  it("crea solo el aporte manual", async () => { const result = await contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "manual", amountMinor: 25, occurredAt: new Date() }); expect(result).toEqual({ contributionId: "contribution-new", transactionId: undefined }); expect(write.set).toHaveBeenCalledTimes(1); expect(write.set.mock.calls[0][1]).toMatchObject({ source: "manual", amountMinor: 25 }); expect(mockedRunTransaction).toHaveBeenCalledTimes(1); });
  it("crea transacción y aporte en la misma operación para transfer", async () => { const result = await contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "transfer", sourceAccountId: "source", amountMinor: 25, occurredAt: new Date() }); expect(result).toEqual({ contributionId: "contribution-new", transactionId: "tx-new" }); expect(write.set).toHaveBeenCalledTimes(2); expect(write.set.mock.calls[0][1]).toMatchObject({ type: "transfer", sourceAccountId: "source", destinationAccountId: "destination", status: "posted", createdAt: expect.any(Date), updatedAt: "__serverTimestamp__" }); expect(write.set.mock.calls[1][1].updatedAt).toBeInstanceOf(Date); expect(write.set.mock.calls[1][1]).toMatchObject({ source: "transfer", transactionId: "tx-new", sourceAccountId: "source" }); });
  it("completa la meta en la misma operación", async () => { await contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "manual", amountMinor: 100, occurredAt: new Date() }); expect(write.update).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: "completed" })); });
  it("rechaza una meta no activa", async () => { mockedGetGoal.mockResolvedValue(goal({ status: "paused" })); await expect(contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "manual", amountMinor: 10, occurredAt: new Date() })).rejects.toThrow("Solo se puede aportar a una meta activa."); expect(mockedRunTransaction).not.toHaveBeenCalled(); });
  it("rechaza transferencia si no hay cuenta vinculada", async () => { mockedGetGoal.mockResolvedValue(goal({ linkedAccountId: null })); await expect(contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "transfer", sourceAccountId: "source", amountMinor: 10, occurredAt: new Date() })).rejects.toThrow(/no tiene cuenta vinculada/); });
  it("rechaza origen igual a destino", async () => { await expect(contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "transfer", sourceAccountId: "destination", amountMinor: 10, occurredAt: new Date() })).rejects.toThrow(/cuentas distintas/); });
  it("solo lee los aportes de su meta", async () => { await contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "manual", amountMinor: 25, occurredAt: new Date() }); expect(where).toHaveBeenCalledWith("goalId", "==", "goal-1"); expect(getDocFromServer).not.toHaveBeenCalled(); });
});

describe("contributeToGoal: reintento", () => {
  const input = () => ({ goalId: "goal-1", source: "transfer" as const, sourceAccountId: "source", amountMinor: 100, occurredAt: new Date("2026-12-24T15:00:00Z"), attempt: {} });
  const failFirst = async (values: ReturnType<typeof input>) => {
    jest.useFakeTimers();
    mockedRunTransaction.mockImplementationOnce((_database, update) => { void update(write); return new Promise(() => {}); });
    const first = contributeToGoal("space-1", "u1", values).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(first).resolves.toBeInstanceOf(UnconfirmedWriteError);
    jest.useRealTimers();
    const [ref, payload] = write.set.mock.calls.at(-1)!;
    return { exists: () => true, id: ref.id, data: () => payload };
  };

  it("si el primer envío llegó, no lo repite aunque ya haya completado la meta", async () => {
    const values = input();
    (getDocFromServer as jest.Mock).mockResolvedValue(await failFirst(values));
    mockedGetGoal.mockResolvedValue(goal({ status: "completed" }));
    await expect(contributeToGoal("space-1", "u1", values)).resolves.toEqual({ contributionId: "contribution-new", transactionId: "tx-new" });
    expect(mockedRunTransaction).toHaveBeenCalledTimes(1);
  });

  it("si no llegó, lo guarda con el mismo id", async () => {
    const values = input();
    await failFirst(values);
    (getDocFromServer as jest.Mock).mockResolvedValue({ exists: () => false });
    await expect(contributeToGoal("space-1", "u1", values)).resolves.toMatchObject({ contributionId: "contribution-new" });
    expect(mockedRunTransaction).toHaveBeenCalledTimes(2);
  });

  it.each([{ amountMinor: 99 }, { sourceAccountId: "otra" }, { note: "Otra" }, { occurredAt: new Date() }])("si llegó con otros datos, no dice que guardó los nuevos: %o", async (change) => {
    const values = input();
    (getDocFromServer as jest.Mock).mockResolvedValue(await failFirst(values));
    await expect(contributeToGoal("space-1", "u1", { ...values, ...change })).rejects.toBeInstanceOf(GoalContributionAlreadySavedError);
    expect(mockedRunTransaction).toHaveBeenCalledTimes(1);
  });
});

it("lista todas las contribuciones", async () => { mockedGetDocs.mockResolvedValue({ docs: [] }); await expect(listGoalContributions("space-1")).resolves.toEqual([]); expect(collection).toHaveBeenCalledWith({}, "spaces", "space-1", "goalContributions"); });

describe("undoGoalContribution", () => {
  const now = new Date("2026-12-24T15:00:00Z");
  const common = { createdBy: "u1", createdAt: now, updatedAt: now, schemaVersion: 2 };
  const contribution = (overrides: Record<string, unknown> = {}) => ({ ...common, goalId: "goal-1", amountMinor: 60, currency: "COP", source: "manual", occurredAt: now, ...overrides });
  const transfer = { source: "transfer", transactionId: "tx-1", sourceAccountId: "source" };
  let documents: Record<string, Record<string, unknown> | undefined>;
  const snapshot = (path: string) => ({ id: path.split("/").at(-1), exists: () => !!documents[path], data: () => documents[path] });
  const pathOf = (ref: { path: unknown[] }) => ref.path.slice(3).join("/");
  const tx = { get: jest.fn(), update: jest.fn(), delete: jest.fn() };
  const undo = () => undoGoalContribution("space-1", "u2", "c-1");

  beforeEach(() => {
    documents = { "goalContributions/c-1": contribution(), "goals/goal-1": goal(), "transactions/tx-1": { status: "posted" } };
    tx.get.mockImplementation(async (ref) => {
      if (tx.delete.mock.calls.length + tx.update.mock.calls.length > 0) throw new Error("Firestore exige leer antes de escribir.");
      return snapshot(pathOf(ref));
    });
    (runTransaction as jest.Mock).mockImplementation(async (_database, update) => update(tx));
    (getDocsFromServer as jest.Mock).mockImplementation(async () => ({ docs: Object.keys(documents).filter((path) => path.startsWith("goalContributions/") && documents[path]).map(snapshot) }));
  });
  const updates = () => tx.update.mock.calls.map(([ref, patch]) => [pathOf(ref), patch]);

  it("borra un aporte manual sin tocar movimientos ni leer los demás aportes", async () => {
    await expect(undo()).resolves.toBeUndefined();
    expect(tx.delete.mock.calls.map(([ref]) => pathOf(ref))).toEqual(["goalContributions/c-1"]);
    expect(tx.update).not.toHaveBeenCalled();
    expect(getDocsFromServer).not.toHaveBeenCalled();
  });

  it("anula la transferencia en la misma operación", async () => {
    documents["goalContributions/c-1"] = contribution(transfer);
    await undo();
    expect(tx.delete).toHaveBeenCalledTimes(1);
    expect(updates()).toEqual([["transactions/tx-1", { status: "void", updatedBy: "u2", updatedAt: "__serverTimestamp__" }]]);
  });

  it("a los 15 s sin respuesta deja de esperar", async () => {
    jest.useFakeTimers();
    mockedRunTransaction.mockReturnValueOnce(new Promise(() => {}));
    const result = undo().catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(result).resolves.toBeInstanceOf(UnconfirmedWriteError);
    jest.useRealTimers();
  });

  it("no completa a medias: un aporte ilegible de la meta impide deshacer", async () => {
    documents["goals/goal-1"] = goal({ status: "completed" });
    documents["goalContributions/rota"] = { goalId: "goal-1", amountMinor: "100" };
    await expect(undo()).rejects.toThrow();
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it("no vuelve a tocar una transferencia ya anulada", async () => {
    documents["goalContributions/c-1"] = contribution(transfer);
    documents["transactions/tx-1"] = { status: "void" };
    await undo();
    expect(tx.delete).toHaveBeenCalledTimes(1);
    expect(tx.update).not.toHaveBeenCalled();
  });

  it.each([[60, "active"], [100, "completed"]])("con %i en otros aportes, la meta completada queda %s", async (amountMinor, status) => {
    documents["goals/goal-1"] = goal({ status: "completed" });
    documents["goalContributions/c-2"] = contribution({ amountMinor });
    await undo();
    expect(where).toHaveBeenCalledWith("goalId", "==", "goal-1");
    expect(updates()).toEqual([["goals/goal-1", { status, updatedAt: expect.any(Date) }]]);
  });

  it.each(["paused", "archived"])("conserva una meta en estado %s", async (status) => {
    documents["goals/goal-1"] = goal({ status });
    await undo();
    expect(tx.delete).toHaveBeenCalledTimes(1);
    expect(tx.update).not.toHaveBeenCalled();
  });

  it("deshace el aporte aunque la meta ya no exista", async () => {
    documents["goals/goal-1"] = undefined;
    await undo();
    expect(tx.delete).toHaveBeenCalledTimes(1);
  });

  it("no escribe nada si el aporte ya se deshizo", async () => {
    documents["goalContributions/c-1"] = undefined;
    await expect(undo()).resolves.toBeUndefined();
    expect(tx.delete).not.toHaveBeenCalled();
    expect(tx.update).not.toHaveBeenCalled();
  });

  it("busca el aporte de un movimiento con una consulta filtrada", async () => {
    documents["goalContributions/c-1"] = contribution(transfer);
    await expect(getGoalContributionByTransaction("space-1", "tx-1")).resolves.toMatchObject({ id: "c-1", transactionId: "tx-1" });
    expect(where).toHaveBeenCalledWith("transactionId", "==", "tx-1");
    documents = {};
    await expect(getGoalContributionByTransaction("space-1", "tx-1")).resolves.toBeNull();
  });
});
