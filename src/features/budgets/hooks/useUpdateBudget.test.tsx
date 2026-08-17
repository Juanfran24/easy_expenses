import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { updateBudget } from "@/src/data/firebase/repositories/budgetsRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useUpdateBudget } from "./useUpdateBudget";

jest.mock("@/src/data/firebase/repositories/budgetsRepository", () => ({
  updateBudget: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedUpdateBudget = updateBudget as jest.Mock;
let latest: ReturnType<typeof useUpdateBudget> | undefined;

const captureLatest = (result: ReturnType<typeof useUpdateBudget>) => {
  latest = result;
};

const Harness = () => {
  const result = useUpdateBudget();
  useEffect(() => {
    captureLatest(result);
  });
  return null;
};

describe("useUpdateBudget", () => {
  beforeEach(() => {
    resetStore();
    latest = undefined;
    mockedUpdateBudget.mockReset().mockResolvedValue({ id: "budget-1" });
  });

  it("actualiza el presupuesto e invalida la lista del espacio", async () => {
    seedStore({ activeSpaceId: "space-1" });
    const queryClient = createTestQueryClient();
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");
    const patch = { limitMinor: 750_000 };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });

    await act(async () => {
      await latest!.mutateAsync({ budgetId: "budget-1", patch });
    });

    expect(mockedUpdateBudget).toHaveBeenCalledWith("space-1", "budget-1", patch);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["space", "space-1", "budgets"],
    });
    act(() => tree.unmount());
    queryClient.clear();
  });

  it("rechaza la actualización si no hay espacio activo", async () => {
    const queryClient = createTestQueryClient();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });

    await act(async () => {
      await expect(
        latest!.mutateAsync({ budgetId: "budget-1", patch: { repeatsMonthly: false } })
      ).rejects.toThrow("No hay un espacio activo");
    });
    expect(mockedUpdateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
    queryClient.clear();
  });
});
