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
let mockFocus = 0;
const mockTabs = { setParams: jest.fn() };

jest.mock("@react-navigation/native", () => ({
  useRoute: () => ({ params: mockParams }),
  useNavigation: () => mockTabs,
  // `mockFocus` changes when the tab loses and regains focus.
  useFocusEffect: (effect: () => void) => jest.requireActual("react").useEffect(effect, [effect, mockFocus]),
}));
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: { role: mockRole, space: { type: mockSpaceType } } }),
}));
jest.mock("@/src/features/spaces/ui/SpaceHeader", () => ({ SpaceHeader: () => null }));
jest.mock("./BillsListV2", () => () => null);
jest.mock("./BudgetsList", () => () => null);
jest.mock("./GoalsList", () => () => null);

let tree: renderer.ReactTestRenderer;

beforeEach(() => {
  mockParams = undefined;
  mockRole = "owner";
  mockSpaceType = "personal";
  mockTabs.setParams.mockReset();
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
const blurAndFocus = () => { mockFocus += 1; act(() => tree.update(screen())); };
const lists = [BillsListV2, BudgetsList, GoalsList];

const shown = () => lists.filter((list) => tree.root.findAllByType(list).length > 0);
const texts = () => tree.root.findAllByType(Text).map(({ props }) => props.children);

it("abre en Pagos, con el título Plan y sin portada ni flecha de volver", () => {
  mount();
  expect(shown()).toEqual([BillsListV2]);
  expect(button("Pagos").props.accessibilityState.selected).toBe(true);
  expect(tree.root.findAllByProps({ accessibilityRole: "header" }).some(({ props }) => props.children === "Plan")).toBe(true);
  expect(texts()).not.toContain("Mi plan");
  expect(button("Volver a Mi plan")).toBeUndefined();
});

it("no intercepta el botón atrás de Android", () => {
  const listen = jest.spyOn(BackHandler, "addEventListener");
  mount();
  open("Metas");
  expect(listen).not.toHaveBeenCalled();
});

it("sigue en la última sección al regresar a la pestaña", () => {
  mount();
  open("Metas");
  blurAndFocus();
  expect(shown()).toEqual([GoalsList]);
});

it("abre la sección que pide un enlace, aunque la persona haya cambiado después", () => {
  mockParams = { section: "goals" };
  mockTabs.setParams.mockImplementation((patch) => { mockParams = { ...mockParams, ...patch }; });
  mount();
  expect(shown()).toEqual([GoalsList]);

  open("Presupuestos");
  expect(mockParams?.section).toBeUndefined();
  blurAndFocus();
  expect(shown()).toEqual([BudgetsList]);

  mockParams = { section: "bills" };
  act(() => tree.update(screen()));
  expect(shown()).toEqual([BillsListV2]);
});

it("consume el mes de Reportes una vez y admite otra entrada después", () => {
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
  open("Pagos");
  open("Presupuestos");
  expect(list().props.initialMonth).toBeUndefined();
  mockParams = { section: "budgets", budgetPreview: month };
  act(() => tree.update(screen()));
  expect(list().props.initialMonth).toEqual(month);
});

it.each([
  ["personal", "owner", true],
  ["personal", "viewer", false],
  ["household", "owner", true],
  ["household", "editor", true],
  ["household", "viewer", false],
] as const)("en un espacio %s, %s ve las tres secciones y crear es %s", (type, role, canCreate) => {
  mockSpaceType = type;
  mockRole = role;
  mount();
  const spaceHeader = tree.root.findByType(SpaceHeader);
  (["Pagos", "Presupuestos", "Metas"] as const).forEach((label, index) => {
    open(label);
    expect(shown()).toEqual([lists[index]]);
    expect(tree.root.findByType(lists[index]).props.canCreate).toBe(canCreate);
    expect(tree.root.findByType(SpaceScreen).props.background).toBeTruthy();
    expect(tree.root.findByType(SpaceHeader)).toBe(spaceHeader);
  });
});
