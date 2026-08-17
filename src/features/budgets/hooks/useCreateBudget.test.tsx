import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { createBudget, NewBudgetInput } from "@/src/data/firebase/repositories/budgetsRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useCreateBudget } from "./useCreateBudget";

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/budgetsRepository", () => ({
  createBudget: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedUseAuth = useAuth as jest.Mock;
const mockedCreateBudget = createBudget as jest.Mock;
let latest: ReturnType<typeof useCreateBudget> | undefined;

const input: NewBudgetInput = {
  periodKey: "2026-08",
  scope: "total",
  limitMinor: 1_000_000,
  currency: "COP",
  repeatsMonthly: true,
};

const captureLatest = (result: ReturnType<typeof useCreateBudget>) => {
  latest = result;
};

const Harness = () => {
  const result = useCreateBudget();
  useEffect(() => {
    captureLatest(result);
  });
  return null;
};

describe("useCreateBudget", () => {
  beforeEach(() => {
    resetStore();
    latest = undefined;
    mockedUseAuth.mockReset().mockReturnValue({ user: { uid: "u1" } });
    mockedCreateBudget.mockReset().mockResolvedValue({ id: "budget-1" });
  });

  it("crea con spaceId/uid e invalida la lista del espacio", async () => {
    seedStore({ activeSpaceId: "space-1" });
    const queryClient = createTestQueryClient();
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });

    await act(async () => {
      await latest!.mutateAsync(input);
    });

    expect(mockedCreateBudget).toHaveBeenCalledWith("space-1", "u1", input);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["space", "space-1", "budgets"],
    });
    act(() => tree.unmount());
    queryClient.clear();
  });

  it("rechaza la creación si no hay usuario autenticado", async () => {
    mockedUseAuth.mockReturnValue({ user: null });
    seedStore({ activeSpaceId: "space-1" });
    const queryClient = createTestQueryClient();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });

    await act(async () => {
      await expect(latest!.mutateAsync(input)).rejects.toThrow("Usuario no autenticado");
    });
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
    queryClient.clear();
  });

  it("rechaza la creación si no hay espacio activo", async () => {
    const queryClient = createTestQueryClient();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withQueryClient(<Harness />, queryClient));
    });

    await act(async () => {
      await expect(latest!.mutateAsync(input)).rejects.toThrow("No hay un espacio activo");
    });
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
    queryClient.clear();
  });
});
