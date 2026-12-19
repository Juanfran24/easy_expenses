import React from "react";
import { BackHandler, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import { SpaceHeader } from "@/src/features/spaces/ui/SpaceHeader";
import PlanWorkspace from "./PaymentsGate";
import BillsListV2 from "./BillsListV2";
import BudgetsList from "./BudgetsList";
import GoalsList from "./GoalsList";

let mockParams: BottomTabParamList["Plan"];
let mockRole: "owner" | "editor" | "viewer";
let mockSpaceType: "personal" | "household";
const mockTabs = { setParams: jest.fn() };

jest.mock("@react-navigation/native", () => ({
  useRoute: () => ({ params: mockParams }),
  useNavigation: () => mockTabs,
  useFocusEffect: jest.requireActual("react").useEffect,
}));
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: { role: mockRole, space: { type: mockSpaceType } } }),
}));
jest.mock("@/src/features/spaces/ui/SpaceHeader", () => ({ SpaceHeader: () => null }));
jest.mock("@/src/components/BottomSheet", () => ({ BottomSheet: () => null }));
jest.mock("@/src/utils", () => ({ Navigation: () => ({ navigate: jest.fn() }) }));
jest.mock("./BillsListV2", () => () => null);
jest.mock("./BudgetsList", () => () => null);
jest.mock("./GoalsList", () => () => null);

let tree: renderer.ReactTestRenderer;
let back: (() => boolean | null | undefined) | undefined;
const remove = jest.fn();

beforeEach(() => {
  mockParams = undefined;
  mockRole = "owner";
  mockSpaceType = "personal";
  mockTabs.setParams.mockClear();
  back = undefined;
  remove.mockClear();
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((event, handler) => {
    expect(event).toBe("hardwareBackPress");
    back = () => handler({ type: "hardwareBackPress", timeStamp: 0 });
    return { remove };
  });
});

afterEach(() => {
  act(() => tree?.unmount());
  jest.restoreAllMocks();
});

const screen = () => (
  <SafeAreaProvider initialMetrics={{
    frame: { x: 0, y: 0, width: 360, height: 800 },
    insets: { top: 24, left: 0, right: 0, bottom: 0 },
  }}>
    <PlanWorkspace />
  </SafeAreaProvider>
);
const mount = () => act(() => { tree = renderer.create(screen()); });
const button = (label: string) => tree.root.findAllByProps({ accessibilityLabel: label })
  .find((entry) => typeof entry.props.onPress === "function")!;
const open = (label: string) => act(() => button(label).props.onPress());
const lists = [BillsListV2, BudgetsList, GoalsList];

it("consume el mes de Reportes una vez y admite otra entrada después de Atrás", () => {
  const month = { spaceId: "space-1", periodKey: "2026-07" };
  mockParams = { section: "budgets", budgetPreview: month };
  mockTabs.setParams.mockImplementation((patch) => { mockParams = { ...mockParams, ...patch }; });
  mount();
  const list = () => tree.root.findByType(BudgetsList);
  const first = list();
  expect(first.props.initialMonth).toEqual(month);
  expect(mockParams.budgetPreview).toBeUndefined();
  act(() => tree.update(screen()));
  expect(list()).toBe(first);
  act(() => { back?.(); });
  open("Presupuestos");
  expect(list().props.initialMonth).toBeUndefined();
  mockParams = { section: "budgets", budgetPreview: month };
  act(() => tree.update(screen()));
  expect(list().props.initialMonth).toEqual(month);
});

it.each([
  ["Pagos programados", BillsListV2],
  ["Presupuestos", BudgetsList],
  ["Metas de ahorro", GoalsList],
] as const)("abre %s desde Mi plan y vuelve con la cabecera", (label, list) => {
  mount();
  const spaceHeader = tree.root.findByType(SpaceHeader);
  expect(lists.every((component) => tree.root.findAllByType(component).length === 0)).toBe(true);
  open(label);
  expect(tree.root.findByType(list).props.canCreate).toBe(true);
  expect(tree.root.findByType(SpaceHeader)).toBe(spaceHeader);
  open("Volver a Mi plan");
  expect(tree.root.findAllByType(list)).toHaveLength(0);
  expect(button(label)).toBeDefined();
});

it("cambia entre listas de Plan y mantiene Pagos de Hogar en lectura para Lector", () => {
  mockSpaceType = "household";
  mockRole = "viewer";
  mount();
  open("Presupuestos");
  open("Pagos");
  expect(button("Pagos").props.accessibilityState.selected).toBe(true);
  expect(tree.root.findByType(BillsListV2).props.canCreate).toBe(false);
  open("Metas");
  expect(tree.root.findByType(GoalsList)).toBeDefined();
  expect(tree.root.findAllByType(BillsListV2)).toHaveLength(0);
});

it.each(["personal", "household"] as const)("mantiene el fondo v2 en las tres secciones de %s", (type) => {
  mockSpaceType = type;
  mockRole = type === "household" ? "viewer" : "owner";
  mount();
  for (const label of ["Pagos programados", "Presupuestos", "Metas de ahorro"]) {
    open(label);
    expect(tree.root.findByType(SpaceScreen).props.background).toBeTruthy();
    open("Volver a Mi plan");
  }
});

it("abre la sección indicada por la ruta y limpia el parámetro con Atrás de Android", () => {
  mockParams = { section: "goals" };
  mockTabs.setParams.mockImplementation(() => { mockParams = undefined; });
  mount();
  expect(tree.root.findAllByType(GoalsList)).toHaveLength(1);

  act(() => { expect(back?.()).toBe(true); });
  expect(mockTabs.setParams).toHaveBeenCalledWith({ section: undefined });
  expect(remove).toHaveBeenCalled();
  expect(tree.root.findAllByType(GoalsList)).toHaveLength(0);
  expect(button("Metas de ahorro")).toBeDefined();

  mockParams = { section: "budgets" };
  act(() => tree.update(screen()));
  expect(tree.root.findAllByType(BudgetsList)).toHaveLength(1);
});

it.each(["editor", "viewer"] as const)("mantiene la navegación de consulta para %s", (role) => {
  mockRole = role;
  mount();
  expect(tree.root.findAllByType(Text).some(({ props }) => props.children === "Añadir al plan")).toBe(role === "editor");
  (["Pagos programados", "Presupuestos", "Metas de ahorro"] as const).forEach((label, index) => {
    open(label);
    expect(tree.root.findByType(lists[index]).props.canCreate).toBe(role === "editor");
    open("Volver a Mi plan");
  });
});

it.each(["owner", "editor"] as const)("habilita Pagos de Hogar para %s", (role) => {
  mockSpaceType = "household";
  mockRole = role;
  mount();
  open("Pagos programados");
  expect(tree.root.findByType(BillsListV2).props.canCreate).toBe(true);
  open("Volver a Mi plan");
  open("Presupuestos");
  expect(tree.root.findByType(BudgetsList).props.canCreate).toBe(true);
});
