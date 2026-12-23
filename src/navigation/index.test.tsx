import React from "react";
import renderer, { act } from "react-test-renderer";
import RootStack from "./index";
import BottomTabStack from "./bottomTab";
import HomeV2 from "../screens/Home/HomeV2";
import TransactionsListV2 from "../screens/Transactions/TransactionsListV2";
import PlanWorkspace from "../screens/Payments/PaymentsGate";
import ReportsV2 from "../screens/Reports/ReportsV2";

jest.mock("@react-navigation/native-stack", () => ({
  createNativeStackNavigator: () => ({ Navigator: "StackNavigator", Screen: "StackScreen" }),
}));
jest.mock("@react-navigation/bottom-tabs", () => ({
  createBottomTabNavigator: () => ({ Navigator: "TabNavigator", Screen: "TabScreen" }),
}));
jest.mock("../screens/Home/HomeV2", () => () => null);
jest.mock("../screens/Transactions/TransactionsListV2", () => () => null);
jest.mock("../screens/Payments/PaymentsGate", () => () => null);
jest.mock("../screens/Reports/ReportsV2", () => () => null);
jest.mock("../screens/Home/HomeGate", () => () => null);
jest.mock("../screens/Transactions/TransactionsGate", () => () => null);
jest.mock("../screens/Reports/ReportsGate", () => () => null);
jest.mock("../screens/Transactions/CreateAndEdit", () => () => null);
jest.mock("../components/AppBarMenu", () => () => null);
jest.mock("../../assets/images/icon_app.svg", () => () => null);
jest.mock("../../assets/images/easy_expenses.svg", () => () => null);
jest.mock("../screens/Configuration", () => () => null);
jest.mock("../screens/Configuration/Spaces", () => ({
  Spaces: () => null,
  HouseholdDetail: () => null,
}));
jest.mock("../screens/Configuration/BankAlertDetection", () => () => null);
jest.mock("../screens/Configuration/CreateHousehold", () => () => null);
jest.mock("../screens/Configuration/CreateCategory", () => () => null);
jest.mock("../screens/Configuration/CategoryManagement", () => () => null);
jest.mock("../screens/Configuration/Accounts", () => () => null);
jest.mock("../screens/Configuration/Accounts/CreateAccount", () => () => null);
jest.mock("../screens/Configuration/Accounts/AccountDetail", () => () => null);
jest.mock("../screens/Transactions/CreateTransactionV2", () => () => null);
jest.mock("../screens/Transactions/TransactionDetailV2", () => () => null);
jest.mock("../screens/Payments/CreateBillV2", () => () => null);
jest.mock("../screens/Payments/CreateBudget", () => () => null);
jest.mock("../screens/Payments/CreateGoal", () => () => null);
jest.mock("../screens/Payments/GoalContributions", () => () => null);
jest.mock("../components/BackButtonHeader", () => () => null);

const routes = ({ props }: React.ReactElement<{ children?: React.ReactNode }>) =>
  React.Children.toArray(props.children).map((entry) => {
    if (!React.isValidElement<{ name: string; component: unknown; options?: { headerShown?: boolean } }>(entry)) {
      throw new Error("Ruta sin declaración");
    }
    return entry.props;
  });

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true, default: () => ({ width: 360, height: 780, scale: 3, fontScale: mockFontScale }),
}));
const tabs = () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<BottomTabStack />); });
  const props = tree.root.findAll(({ type }) => (type as unknown) === "TabScreen").map((tab) => tab.props);
  act(() => tree.unmount());
  return props;
};

it("reparte la barra por igual para que quede centrada, salvo con letra grande", () => {
  const widths = () => tabs().map(({ options }) => options.tabBarItemStyle?.flex ?? 1);
  expect(widths()).toEqual([1, 1, 1, 1]);
  mockFontScale = 2;
  expect(widths()).toEqual([1, 1.5, 1, 1.5]);
  mockFontScale = 1;
});

it("monta directamente las cuatro pantallas v2", () => {
  expect(tabs().map(({ name, component }) => [name, component])).toEqual([
    ["Inicio", HomeV2],
    ["Movimientos", TransactionsListV2],
    ["Plan", PlanWorkspace],
    ["Reportes", ReportsV2],
  ]);
});

it("muestra Historial en la pestaña y en el lector de pantalla, sin cambiar el destino", () => {
  expect(tabs()[1]).toMatchObject({
    name: "Movimientos",
    component: TransactionsListV2,
    options: { tabBarLabel: "Historial", tabBarAccessibilityLabel: "Historial" },
  });
});

it("no registra rutas v1 en el stack autenticado", () => {
  const stack = routes(RootStack());
  expect(stack[0]).toMatchObject({ name: "Home", component: BottomTabStack });
  expect(stack.map(({ name }) => name)).toEqual([
    "Home", "Configuration", "CategoryManagement", "CreateCategory", "Accounts", "Spaces", "HouseholdDetail",
    "BankAlertDetection", "CreateHousehold", "CreateAccount", "AccountDetail", "CreateTransactionV2",
    "TransactionsListV2", "TransactionDetailV2", "CreateBillV2", "CreateBudget",
    "CreateGoal", "GoalContributions",
  ]);
});

it("delega la cabecera de Movimientos del stack a la pantalla v2", () => {
  expect(routes(RootStack()).find(({ name }) => name === "TransactionsListV2"))
    .toMatchObject({ component: TransactionsListV2, options: { headerShown: false } });
});

it("Inicio y Configuración usan solo sus propias cabeceras", () => {
  const stack = routes(RootStack());
  for (const name of ["Home", "Configuration", "BankAlertDetection", "Spaces", "HouseholdDetail", "CreateHousehold"]) {
    expect(stack.find((route) => route.name === name)?.options?.headerShown).toBe(false);
  }
});
