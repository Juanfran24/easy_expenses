import React from "react";
import { Alert, Switch } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import { SelectField } from "@/src/components/SelectField";
import {
  createBudget,
  updateBudget,
} from "@/src/data/firebase/repositories/budgetsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import { Budget, serializeBudget } from "@/src/models/Budget";
import { Space } from "@/src/models/Space";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { createNavigationMock } from "@/src/test/navigationMock";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import CreateBudget from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
let mockRouteParams: { budget?: ReturnType<typeof serializeBudget> } | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
}));
jest.mock("@/src/data/firebase/repositories/budgetsRepository", () => ({
  createBudget: jest.fn(),
  updateBudget: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const mockedCreateBudget = createBudget as jest.Mock;
const mockedUpdateBudget = updateBudget as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

const space: Space = {
  id: "space-1",
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const category: SpaceCategory = {
  id: "cat-1",
  name: "Mercado",
  type: "expense",
  icon: "cart",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const editingBudget: Budget = {
  id: "2025-01_category_cat-1",
  periodKey: "2025-01",
  scope: "category",
  categoryId: "cat-1",
  limitMinor: 80_000,
  currency: "COP",
  repeatsMonthly: false,
  createdBy: "u1",
  createdAt: new Date("2025-01-01"),
  updatedAt: new Date("2025-01-01"),
  schemaVersion: 2,
};

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date("2026-08-15T12:00:00.000Z"));
  mockRouteParams = undefined;
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: "space-1" });
  });
  queryClient = createTestQueryClient();
  mockedCreateBudget.mockReset();
  mockedUpdateBudget.mockReset();
  mockedListSpaceCategories.mockReset().mockResolvedValue([category]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(space);
  mockNavigation.goBack.mockReset();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<CreateBudget />, queryClient)}
      </SafeAreaProvider>
    );
  });
  return tree;
};

const field = (tree: renderer.ReactTestRenderer, label: string) =>
  tree.root.findAllByType(SelectField).find((candidate) => candidate.props.label === label)!;

const submit = (tree: renderer.ReactTestRenderer, title: string) =>
  tree.root.findAllByType(AppButton).find((candidate) => candidate.props.title === title)!;

describe("CreateBudget — creación", () => {
  it("precarga el periodo compartido cuando se crea desde otro mes", async () => {
    act(() => seedStore({ periodKey: "2026-07" }));

    const tree = await renderScreen();

    expect(field(tree, "Periodo").props.value).toBe("2026-07");
    act(() => tree.unmount());
  });

  it("crea un presupuesto de categoría con los campos correctos y vuelve atrás", async () => {
    mockedCreateBudget.mockResolvedValue({ id: "new-budget" });
    const tree = await renderScreen();

    act(() => field(tree, "Alcance").props.onChange("category"));
    act(() => {
      field(tree, "Categoría").props.onChange("cat-1");
      tree.root.findByType(AmountField).props.onChangeAmount(50_000);
      tree.root.findByType(Switch).props.onValueChange(true);
    });
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(mockedCreateBudget).toHaveBeenCalledWith("space-1", "u1", {
      periodKey: "2026-08",
      scope: "category",
      categoryId: "cat-1",
      limitMinor: 50_000,
      currency: "COP",
      repeatsMonthly: true,
    });
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("valida que el límite sea positivo", async () => {
    const tree = await renderScreen();
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(tree.root.findByType(AmountField).props.errorText).toBe(
      "El límite debe ser un valor mayor que cero."
    );
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("exige categoría cuando el alcance es categoría", async () => {
    const tree = await renderScreen();
    act(() => {
      field(tree, "Alcance").props.onChange("category");
      tree.root.findByType(AmountField).props.onChangeAmount(50_000);
    });
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(Alert.alert).toHaveBeenCalledWith("Error", "Selecciona una categoría.");
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("muestra el error del backend y no navega atrás", async () => {
    mockedCreateBudget.mockRejectedValue(new Error("Ya existe un presupuesto para este alcance."));
    const tree = await renderScreen();
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(50_000));
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(Alert.alert).toHaveBeenCalledWith(
      "Error",
      "Ya existe un presupuesto para este alcance."
    );
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe("CreateBudget — edición", () => {
  beforeEach(() => {
    mockRouteParams = { budget: serializeBudget(editingBudget) };
  });

  it("precarga y deshabilita periodo, alcance y categoría", async () => {
    const tree = await renderScreen();

    expect(field(tree, "Periodo").props).toEqual(
      expect.objectContaining({ value: "2025-01", disabled: true })
    );
    expect(field(tree, "Periodo").props.options).toEqual([
      { label: "2025-01", value: "2025-01" },
    ]);
    expect(field(tree, "Alcance").props).toEqual(
      expect.objectContaining({ value: "category", disabled: true })
    );
    expect(field(tree, "Categoría").props).toEqual(
      expect.objectContaining({ value: "cat-1", disabled: true })
    );
    expect(tree.root.findByType(AmountField).props.amountMinor).toBe(80_000);
    act(() => tree.unmount());
  });

  it("actualiza únicamente límite y repetición mensual", async () => {
    mockedUpdateBudget.mockResolvedValue({ id: editingBudget.id });
    const tree = await renderScreen();
    act(() => {
      tree.root.findByType(AmountField).props.onChangeAmount(90_000);
      tree.root.findByType(Switch).props.onValueChange(true);
    });
    await act(async () => submit(tree, "Guardar cambios").props.onPress());

    expect(mockedUpdateBudget).toHaveBeenCalledWith("space-1", editingBudget.id, {
      limitMinor: 90_000,
      repeatsMonthly: true,
    });
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
