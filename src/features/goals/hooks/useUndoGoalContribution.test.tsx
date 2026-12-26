import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { undoGoalContribution } from "@/src/data/firebase/repositories/goalContributionsRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useUndoGoalContribution } from "./useUndoGoalContribution";

jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/goalContributionsRepository", () => ({ undoGoalContribution: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

let latest: ReturnType<typeof useUndoGoalContribution> | undefined;
const Harness = () => { const value = useUndoGoalContribution(); useEffect(() => { latest = value; }); return null; };

it("deshace el aporte e invalida metas, aportes y movimientos", async () => {
  resetStore();
  seedStore({ activeSpaceId: "space-1" });
  (useAuth as jest.Mock).mockReturnValue({ user: { uid: "u1" } });
  (undoGoalContribution as jest.Mock).mockResolvedValue(undefined);
  const client = createTestQueryClient();
  const spy = jest.spyOn(client, "invalidateQueries");
  let tree!: ReturnType<typeof renderer.create>;
  act(() => { tree = renderer.create(withQueryClient(<Harness />, client)); });

  await act(async () => { await latest!.mutateAsync("c1"); });

  expect(undoGoalContribution).toHaveBeenCalledWith("space-1", "u1", "c1");
  expect(spy.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
    ["space", "space-1", "goals"],
    ["space", "space-1", "goalContributions"],
    ["space", "space-1", "transactions"],
  ]);
  act(() => tree.unmount());
  client.clear();
});
