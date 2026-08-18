import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import { contributeToGoal, listGoalContributions } from "./goalContributionsRepository";
import { getAccount } from "./accountsRepository";
import { getGoal } from "./goalsRepository";
import { getSpace } from "./spacesRepository";

jest.mock("../../../database", () => ({ database: {} }));
jest.mock("firebase/firestore", () => ({ ...jest.requireActual("firebase/firestore"), collection: jest.fn(() => ({ kind: "collection" })), doc: jest.fn((...args) => args.length === 1 ? { id: "auto-id" } : { path: args }), query: jest.fn((ref) => ref), orderBy: jest.fn(), getDocs: jest.fn(), writeBatch: jest.fn() }));
jest.mock("./goalsRepository", () => ({ getGoal: jest.fn() }));
jest.mock("./spacesRepository", () => ({ getSpace: jest.fn() }));
jest.mock("./accountsRepository", () => ({ getAccount: jest.fn() }));

const mockedGetGoal = getGoal as jest.Mock; const mockedGetSpace = getSpace as jest.Mock; const mockedGetAccount = getAccount as jest.Mock; const mockedGetDocs = getDocs as jest.Mock; const mockedWriteBatch = writeBatch as jest.Mock;
const goal = (overrides: Record<string, unknown> = {}) => ({ id: "goal-1", name: "Viaje", targetAmountMinor: 100, currency: "COP", linkedAccountId: "destination", icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2, ...overrides });
let batchSet: jest.Mock; let batchUpdate: jest.Mock; let batchCommit: jest.Mock;

beforeEach(() => { jest.clearAllMocks(); mockedGetGoal.mockResolvedValue(goal()); mockedGetSpace.mockResolvedValue({ baseCurrency: "COP" }); mockedGetAccount.mockImplementation((_spaceId, id) => Promise.resolve({ id, currency: "COP", archivedAt: null })); mockedGetDocs.mockResolvedValue({ docs: [] }); batchSet = jest.fn(); batchUpdate = jest.fn(); batchCommit = jest.fn().mockResolvedValue(undefined); mockedWriteBatch.mockReturnValue({ set: batchSet, update: batchUpdate, commit: batchCommit }); let next = 0; (doc as jest.Mock).mockImplementation((...args) => args.length === 1 ? { id: next++ === 0 ? "tx-new" : "contribution-new" } : { path: args }); });

describe("contributeToGoal", () => {
  it("crea solo el aporte manual", async () => { const result = await contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "manual", amountMinor: 25, occurredAt: new Date() }); expect(result).toEqual({ contributionId: "tx-new", transactionId: undefined }); expect(batchSet).toHaveBeenCalledTimes(1); expect(batchSet.mock.calls[0][1]).toMatchObject({ source: "manual", amountMinor: 25 }); expect(batchCommit).toHaveBeenCalledTimes(1); });
  it("crea transacción y aporte en el mismo batch para transfer", async () => { const result = await contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "transfer", sourceAccountId: "source", amountMinor: 25, occurredAt: new Date() }); expect(result).toEqual({ contributionId: "contribution-new", transactionId: "tx-new" }); expect(batchSet).toHaveBeenCalledTimes(2); expect(batchSet.mock.calls[0][1]).toMatchObject({ type: "transfer", sourceAccountId: "source", destinationAccountId: "destination", status: "posted" }); expect(batchSet.mock.calls[1][1]).toMatchObject({ source: "transfer", transactionId: "tx-new", sourceAccountId: "source" }); });
  it("completa la meta dentro del batch", async () => { await contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "manual", amountMinor: 100, occurredAt: new Date() }); expect(batchUpdate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ status: "completed" })); });
  it("rechaza una meta no activa", async () => { mockedGetGoal.mockResolvedValue(goal({ status: "paused" })); await expect(contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "manual", amountMinor: 10, occurredAt: new Date() })).rejects.toThrow("Solo se puede aportar a una meta activa."); expect(mockedWriteBatch).not.toHaveBeenCalled(); });
  it("rechaza transferencia si no hay cuenta vinculada", async () => { mockedGetGoal.mockResolvedValue(goal({ linkedAccountId: null })); await expect(contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "transfer", sourceAccountId: "source", amountMinor: 10, occurredAt: new Date() })).rejects.toThrow(/no tiene cuenta vinculada/); });
  it("rechaza origen igual a destino", async () => { await expect(contributeToGoal("space-1", "u1", { goalId: "goal-1", source: "transfer", sourceAccountId: "destination", amountMinor: 10, occurredAt: new Date() })).rejects.toThrow(/cuentas distintas/); });
});

it("lista todas las contribuciones", async () => { mockedGetDocs.mockResolvedValue({ docs: [] }); await expect(listGoalContributions("space-1")).resolves.toEqual([]); expect(collection).toHaveBeenCalledWith({}, "spaces", "space-1", "goalContributions"); });
