import React from "react";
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
jest.mock("../screens/Configuration/Accounts/Transfer", () => () => null);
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

it("monta directamente las cuatro pantallas v2", () => {
  expect(routes(BottomTabStack()).map(({ name, component }) => [name, component])).toEqual([
    ["Inicio", HomeV2],
    ["Movimientos", TransactionsListV2],
    ["Plan", PlanWorkspace],
    ["Reportes", ReportsV2],
  ]);
});

it("muestra Historial sin cambiar el destino ni el nombre accesible de Movimientos", () => {
  expect(routes(BottomTabStack())[1]).toMatchObject({
    name: "Movimientos",
    component: TransactionsListV2,
    options: { tabBarLabel: "Historial", tabBarAccessibilityLabel: "Movimientos" },
  });
});

it("no registra rutas v1 en el stack autenticado", () => {
  const stack = routes(RootStack());
  expect(stack[0]).toMatchObject({ name: "Home", component: BottomTabStack });
  expect(stack.map(({ name }) => name)).toEqual([
    "Home", "Configuration", "CategoryManagement", "CreateCategory", "Accounts", "Spaces", "HouseholdDetail",
    "BankAlertDetection", "CreateHousehold", "CreateAccount", "AccountDetail", "AccountTransfer", "CreateTransactionV2",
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
