import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { getGoalContributionByTransaction } from "@/src/data/firebase/repositories/goalContributionsRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useGoalContributionForTransaction } from "./useGoalContributionForTransaction";

jest.mock("@/src/data/firebase/repositories/goalContributionsRepository", () => ({ getGoalContributionByTransaction: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

let latest: ReturnType<typeof useGoalContributionForTransaction> | undefined;
const Harness = ({ enabled }: { enabled: boolean }) => {
  const value = useGoalContributionForTransaction("tx-1", enabled);
  useEffect(() => { latest = value; });
  return null;
};

it("solo consulta cuando está habilitado y se actualiza al invalidar los aportes", async () => {
  resetStore();
  seedStore({ activeSpaceId: "space-1" });
  const lookup = jest.mocked(getGoalContributionByTransaction).mockResolvedValue({ id: "c1" } as never);
  const client = createTestQueryClient();
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(withQueryClient(<Harness enabled={false} />, client)); });
  expect(lookup).not.toHaveBeenCalled();

  await act(async () => { tree.update(withQueryClient(<Harness enabled />, client)); });
  expect(lookup).toHaveBeenCalledWith("space-1", "tx-1");
  expect(latest?.data).toEqual({ id: "c1" });

  lookup.mockResolvedValue(null);
  await act(async () => { await client.invalidateQueries({ queryKey: ["space", "space-1", "goalContributions"] }); });
  expect(latest?.data).toBeNull();
  act(() => tree.unmount());
  client.clear();
});
