import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { listGoalContributions } from "@/src/data/firebase/repositories/goalContributionsRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useGoalContributions } from "./useGoalContributions";
jest.mock("@/src/data/firebase/repositories/goalContributionsRepository", () => ({ listGoalContributions: jest.fn() })); jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() })); jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));
let latest: ReturnType<typeof useGoalContributions> | undefined; const Harness = () => { const value = useGoalContributions(); useEffect(() => { latest = value; }); return null; };
it("lista todas las contribuciones del espacio activo", async () => { resetStore(); seedStore({ activeSpaceId: "space-1" }); (listGoalContributions as jest.Mock).mockResolvedValue([{ id: "c1" }]); const client = createTestQueryClient(); let tree!: ReturnType<typeof renderer.create>; await act(async () => { tree = renderer.create(withQueryClient(<Harness />, client)); }); expect(listGoalContributions).toHaveBeenCalledWith("space-1"); expect(latest?.data).toEqual([{ id: "c1" }]); act(() => tree.unmount()); client.clear(); });
