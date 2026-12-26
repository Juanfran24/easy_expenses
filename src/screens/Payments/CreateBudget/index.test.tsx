import React from "react";
import { Switch } from "react-native";
import { FirebaseError } from "firebase/app";
import { AppDialog } from "@/src/components/AppDialog";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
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
import type { RootStackParamList } from "@/src/navigation";
import { useStore } from "@/src/store";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
let mockRouteParams: RootStackParamList["CreateBudget"];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  usePreventRemove: jest.fn(),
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
  jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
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

const expectNoRepeatOption = (tree: renderer.ReactTestRenderer) => {
  expect(tree.root.findAllByType(Switch)).toHaveLength(0);
  expect(tree.root.findAll((node) => node.props.accessibilityLabel === "Preferencias")).toHaveLength(0);
};

describe("CreateBudget - creación", () => {
  it.each([["space-1", "2026-07"], ["space-2", "2026-08"]])("el periodo inicial solo se hereda en el espacio de origen (%s) y sigue editable", async (spaceId, expected) => {
    act(() => seedStore({ periodKey: "2026-08" }));
    mockRouteParams = { initialMonth: { spaceId, periodKey: "2026-07" } };
    const tree = await renderScreen();
    expect(field(tree, "Mes").props.value).toBe(expected);
    act(() => field(tree, "Mes").props.onChange("2026-06"));
    expect(field(tree, "Mes").props.value).toBe("2026-06");
    expect(useStore.getState().periodKey).toBe("2026-08");
    act(() => tree.unmount());
  });
  it("no muestra ni guarda el borrador de A al pasar a B; reentrar en B abre el alta nueva", async () => {
    const otherSpace = { ...space, id: "space-2" };
    mockedListUserSpaceRefs.mockResolvedValue([
      { spaceId: space.id, role: "owner" }, { spaceId: otherSpace.id, role: "editor" },
    ]);
    mockedGetSpace.mockImplementation(async (spaceId) => spaceId === otherSpace.id ? otherSpace : space);
    mockRouteParams = { budget: serializeBudget(editingBudget) };
    const tree = await renderScreen();
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(90_000));
    const save = submit(tree, "Guardar cambios").props.onPress;

    act(() => seedStore({ activeSpaceId: otherSpace.id }));
    expect(tree.root.findAllByType(AmountField)).toHaveLength(0);
    await act(async () => save());
    expect(mockedUpdateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());

    mockRouteParams = undefined;
    const reopened = await renderScreen();
    expect(reopened.root.findByType(AmountField).props.amountMinor).toBeNull();
    expect(submit(reopened, "Crear presupuesto")).toBeDefined();
    act(() => reopened.unmount());
  });

  it("no expone campos ni acciones de alta si el espacio es de solo lectura", async () => {
    mockedListUserSpaceRefs.mockResolvedValue([{ spaceId: "space-1", role: "viewer" }]);
    const tree = await renderScreen();
    expect(tree.root.findAllByType(AmountField)).toHaveLength(0);
    expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("permite crear una categoría de gasto desde el selector sin perder el límite", async () => {
    const tree = await renderScreen();
    act(() => {
      field(tree, "¿Qué quieres limitar?").props.onChange("category");
      tree.root.findByType(AmountField).props.onChangeAmount(50_000);
    });
    const tap = (label: string) => act(() => tree.root.findAll((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0].props.onPress());
    await act(async () => { await jest.advanceTimersByTimeAsync(10); });
    tap("Categoría");
    tap("Crear categoría");
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateCategory", { spaceId: "space-1", type: "expense", lockType: true });
    expect(tree.root.findByType(AmountField).props.amountMinor).toBe(50_000);
    act(() => tree.unmount());
  });

  it("precarga el periodo compartido cuando se crea desde otro mes", async () => {
    act(() => seedStore({ periodKey: "2026-07" }));

    const tree = await renderScreen();

    expect(field(tree, "Mes").props.value).toBe("2026-07");
    act(() => tree.unmount());
  });

  it("crea un presupuesto de categoría con los campos correctos y vuelve atrás", async () => {
    mockedCreateBudget.mockResolvedValue({ id: "new-budget" });
    const tree = await renderScreen();

    expectNoRepeatOption(tree);
    act(() => field(tree, "¿Qué quieres limitar?").props.onChange("category"));
    act(() => {
      field(tree, "Categoría").props.onChange("cat-1");
      tree.root.findByType(AmountField).props.onChangeAmount(50_000);
    });
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(mockedCreateBudget).toHaveBeenCalledWith("space-1", "u1", {
      periodKey: "2026-08",
      scope: "category",
      categoryId: "cat-1",
      limitMinor: 50_000,
      currency: "COP",
      attempt: expect.anything(),
    });
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("valida que el límite sea positivo", async () => {
    const tree = await renderScreen();
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(tree.root.findByType(AmountField).props.errorText).toBe(
      "Escribe un límite mayor que cero."
    );
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("exige categoría cuando el alcance es categoría", async () => {
    const tree = await renderScreen();
    act(() => {
      field(tree, "¿Qué quieres limitar?").props.onChange("category");
      tree.root.findByType(AmountField).props.onChangeAmount(50_000);
    });
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(AppDialog.alert).toHaveBeenCalledWith("Revisa los datos", "Elige una categoría.");
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("un guardado sin confirmar lo avisa y solo deja corregir el límite antes de reintentar", async () => {
    const error = new UnconfirmedWriteError(new Promise(() => {}));
    mockedCreateBudget.mockRejectedValueOnce(error).mockResolvedValueOnce({ id: "2026-08_total" });
    const tree = await renderScreen();
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(50_000));
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(AppDialog.alert).toHaveBeenCalledWith("Cambio sin confirmar", error.message);
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    // Otro mes u otro alcance serían un segundo presupuesto.
    expect(field(tree, "Mes").props.disabled).toBe(true);
    expect(field(tree, "¿Qué quieres limitar?").props.disabled).toBe(true);

    act(() => tree.root.findByType(AmountField).props.onChangeAmount(60_000));
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());
    const [[, , first], [, , retry]] = mockedCreateBudget.mock.calls;
    expect(retry.attempt).toBe(first.attempt);
    expect(retry.limitMinor).toBe(60_000);
    act(() => tree.unmount());
  });

  it("no enseña el mensaje en inglés de Firebase", async () => {
    mockedCreateBudget.mockRejectedValue(new FirebaseError("unavailable", "client is offline"));
    const tree = await renderScreen();
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(50_000));
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());
    expect(AppDialog.alert).toHaveBeenCalledWith("No se guardó el presupuesto", "Revisa tu conexión e inténtalo de nuevo.");
    act(() => tree.unmount());
  });

  it.each([
    ["si ya hay uno igual, dice dónde editarlo", 'Ya existe un presupuesto para el periodo "2026-08" y este alcance.', "Ya tienes un presupuesto igual para ese mes. Edítalo en Presupuestos."],
    ["no enseña un mensaje interno", 'Categoría no resuelta para categoryId "cat-1".', "Revisa tu conexión e inténtalo de nuevo."],
  ])("%s y no navega atrás", async (_name, message, shown) => {
    mockedCreateBudget.mockRejectedValue(new Error(message));
    const tree = await renderScreen();
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(50_000));
    await act(async () => submit(tree, "Crear presupuesto").props.onPress());

    expect(AppDialog.alert).toHaveBeenCalledWith(
      "No se guardó el presupuesto",
      shown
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

    expect(field(tree, "Mes").props).toEqual(
      expect.objectContaining({ value: "2025-01", disabled: true })
    );
    expect(field(tree, "Mes").props.options).toEqual([
      { label: "Enero de 2025", value: "2025-01" },
    ]);
    expect(field(tree, "¿Qué quieres limitar?").props).toEqual(
      expect.objectContaining({ value: "category", disabled: true })
    );
    expect(field(tree, "Categoría").props).toEqual(
      expect.objectContaining({ value: "cat-1", disabled: true })
    );
    expect(tree.root.findByType(AmountField).props.amountMinor).toBe(80_000);
    act(() => tree.unmount());
  });

  it.each([false, true])("actualiza únicamente el límite (repeatsMonthly guardado: %s)", async (repeatsMonthly) => {
    mockRouteParams = { budget: serializeBudget({ ...editingBudget, repeatsMonthly }) };
    mockedUpdateBudget.mockResolvedValue({ id: editingBudget.id });
    const tree = await renderScreen();
    expectNoRepeatOption(tree);
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(90_000));
    await act(async () => submit(tree, "Guardar cambios").props.onPress());

    expect(mockedUpdateBudget).toHaveBeenCalledWith("space-1", editingBudget.id, {
      limitMinor: 90_000,
    });
    expect(mockedCreateBudget).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
