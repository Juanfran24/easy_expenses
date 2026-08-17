import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { listBudgets } from "@/src/data/firebase/repositories/budgetsRepository";
import { useBudgets } from "./useBudgets";

jest.mock("@/src/data/firebase/repositories/budgetsRepository", () => ({
  listBudgets: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListBudgets = listBudgets as jest.Mock;
let latest: ReturnType<typeof useBudgets> | undefined;

const captureLatest = (result: ReturnType<typeof useBudgets>) => {
  latest = result;
};

const Harness = () => {
  const result = useBudgets();
  useEffect(() => {
    captureLatest(result);
  });
  return null;
};

describe("useBudgets", () => {
  beforeEach(() => {
    resetStore();
    latest = undefined;
    mockedListBudgets.mockReset();
  });

  it("lista los presupuestos del espacio activo", async () => {
    const budgets = [{ id: "budget-1" }];
    mockedListBudgets.mockResolvedValue(budgets);
    seedStore({ activeSpaceId: "space-1" });
    const queryClient = createTestQueryClient();
    let tree!: ReturnType<typeof renderer.create>;

    await act(async () => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });

    expect(mockedListBudgets).toHaveBeenCalledWith("space-1");
    expect(latest?.data).toEqual(budgets);
    act(() => tree.unmount());
    queryClient.clear();
  });

  it("sin espacio activo deja la consulta deshabilitada", () => {
    const queryClient = createTestQueryClient();
    let tree!: ReturnType<typeof renderer.create>;

    act(() => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });

    expect(mockedListBudgets).not.toHaveBeenCalled();
    expect(latest?.fetchStatus).toBe("idle");
    act(() => tree.unmount());
    queryClient.clear();
  });
});
