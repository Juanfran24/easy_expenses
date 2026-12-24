// Un guardado sin confirmar puede llegar tarde: al llegar, las listas afectadas se releen.
import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { useCreateBudget, useUpdateBudget } from "@/src/features/budgets";
import {
  useContributeToGoal, useCreateGoal, useDeleteGoal, useSetGoalStatus, useUndoGoalContribution, useUpdateGoal,
} from "@/src/features/goals";
import { useCreateTransaction } from "@/src/features/transactions/hooks/useCreateTransaction";
import { useUpdateTransaction } from "@/src/features/transactions/hooks/useUpdateTransaction";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { UnconfirmedWriteError } from "./documentAccess";

let mockWrite: Promise<never>;
const mockFail = () => mockWrite;
jest.mock("@/src/database", () => ({ database: {}, auth: { currentUser: null } }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
jest.mock("./repositories/budgetsRepository", () => ({ createBudget: () => mockFail(), updateBudget: () => mockFail() }));
jest.mock("./repositories/goalsRepository", () => ({
  createGoal: () => mockFail(), updateGoal: () => mockFail(), setGoalStatus: () => mockFail(), deleteGoal: () => mockFail(),
}));
jest.mock("./repositories/goalContributionsRepository", () => ({
  contributeToGoal: () => mockFail(), undoGoalContribution: () => mockFail(),
}));
jest.mock("./repositories/transactionsRepository", () => ({
  createTransaction: () => mockFail(), updateTransaction: () => mockFail(),
}));

const goals = ["space", "space-1", "goals"];
const contributions = ["space", "space-1", "goalContributions"];
const transactions = ["space", "space-1", "transactions"];
const budgets = ["space", "space-1", "budgets"];
type Mutation = { mutateAsync: (input: never) => Promise<unknown> };

it.each<[string, () => Mutation, unknown, string[][]]>([
  ["useCreateBudget", useCreateBudget, {}, [budgets]],
  ["useUpdateBudget", useUpdateBudget, {}, [budgets]],
  ["useCreateGoal", useCreateGoal, {}, [goals]],
  ["useUpdateGoal", useUpdateGoal, {}, [goals]],
  ["useSetGoalStatus", useSetGoalStatus, {}, [goals]],
  ["useDeleteGoal", useDeleteGoal, "g1", [goals]],
  ["useContributeToGoal", useContributeToGoal, {}, [goals, contributions, transactions]],
  ["useUndoGoalContribution", useUndoGoalContribution, "c1", [goals, contributions, transactions]],
  ["useCreateTransaction", useCreateTransaction, {}, [transactions]],
  ["useUpdateTransaction", useUpdateTransaction, { transactionId: "t1", patch: { note: "Pan" } }, [transactions]],
  ["useUpdateTransaction (anular)", useUpdateTransaction, { transactionId: "t1", patch: { status: "void" } }, [goals, contributions, transactions]],
])("%s", async (_name, useHook, input, keys) => {
  resetStore();
  seedStore({ activeSpaceId: "space-1" });
  let arrive!: () => void;
  mockWrite = Promise.reject(new UnconfirmedWriteError(new Promise<void>((resolve) => { arrive = resolve; })));
  mockWrite.catch(() => {});

  let mutation!: Mutation;
  const Harness = () => {
    const value = useHook();
    useEffect(() => { mutation = value; });
    return null;
  };
  const client = createTestQueryClient();
  const invalidate = jest.spyOn(client, "invalidateQueries");
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(withQueryClient(<Harness />, client)); });
  await act(async () => { await expect(mutation.mutateAsync(input as never)).rejects.toBeInstanceOf(UnconfirmedWriteError); });
  // Quien espera puede haber cerrado ya el formulario y cambiado de espacio.
  act(() => { tree.unmount(); seedStore({ activeSpaceId: "space-2" }); });
  expect(invalidate).not.toHaveBeenCalled();

  await act(async () => { arrive(); });
  expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual(expect.arrayContaining(keys));
  expect(invalidate).toHaveBeenCalledTimes(keys.length);
  client.clear();
});
