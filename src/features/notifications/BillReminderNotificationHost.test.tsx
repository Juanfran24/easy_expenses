import React from "react";
import { Text, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import type { NotificationResponse } from "expo-notifications";
import {
  createNavigationContainerRef, createNavigatorFactory, NavigationContainer, StackRouter, TabRouter, useNavigation,
  useNavigationBuilder, useRoute,
} from "@react-navigation/native";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { BankAlertNotificationHost } from "@/src/features/bank-alerts/BankAlertNotificationHost";
import { flush, hasText, makeSpace, withSafeArea, type Tree } from "@/src/features/bank-alerts/test/bankAlertTestHelpers";
import type { UserSpace } from "@/src/features/spaces";
import { useStore } from "@/src/store";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { BillReminderNotificationHost } from "./BillReminderNotificationHost";

// Igual que trayNavigation.test.tsx: el núcleo real de React Navigation con
// navegadores mínimos y las rutas de la app. El store del espacio también es real.

// Dibujar el diálogo por primera vez pasa de 5 s con el equipo ocupado.
jest.setTimeout(15000);

const mockTaps = new Set<(response: NotificationResponse) => void>();
let mockLast: NotificationResponse | null = null;
jest.mock("expo-notifications", () => ({
  DEFAULT_ACTION_IDENTIFIER: "default",
  getLastNotificationResponse: () => mockLast,
  clearLastNotificationResponse: () => { mockLast = null; },
  addNotificationResponseReceivedListener: (listener: (response: NotificationResponse) => void) => {
    mockTaps.add(listener);
    return { remove: () => { mockTaps.delete(listener); } };
  },
}));
jest.mock("expo-secure-store", () => ({ getItemAsync: async () => null }));
jest.mock("@/src/features/bank-alerts/BankAlertReview", () => ({ BankAlertReview: () => null }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));
let mockAuth: { user: { uid: string } | null; workspaceStatus: string };
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => mockAuth }));
let mockSpaces: { data?: UserSpace[]; isLoading: boolean; error: unknown };
jest.mock("@/src/features/spaces/hooks/useUserSpaces", () => ({ useUserSpaces: () => mockSpaces }));

const personal: UserSpace = { space: makeSpace(), role: "owner" };
const household: UserSpace = { space: makeSpace({ id: "home-1", type: "household" }), role: "viewer" };

/* eslint-disable @typescript-eslint/no-explicit-any */
const navigatorOf = (router: any) => createNavigatorFactory(({ children }: any) => {
  const { state, descriptors, NavigationContent } = useNavigationBuilder(router, { children }) as any;
  return <NavigationContent>{state.routes.map((route: any) => <View key={route.key}>{descriptors[route.key].render()}</View>)}</NavigationContent>;
})() as any;
const Stack = navigatorOf(StackRouter);
const Tab = navigatorOf(TabRouter);
const Plan = () => <Text>{`section:${(useRoute().params as any)?.section ?? "none"}`}</Text>;
const Empty = () => null;
const Form = () => {
  const [value, setValue] = React.useState("a");
  React.useEffect(() => { setValue("b"); }, []);
  return useDiscardChanges(useNavigation() as any, [value]).dialog;
};
const Home = () => (
  <Tab.Navigator>
    <Tab.Screen name="Inicio" component={Empty} />
    <Tab.Screen name="Movimientos" component={Empty} />
    <Tab.Screen name="Plan" component={Plan} />
  </Tab.Navigator>
);
const Root = () => (
  <Stack.Navigator>
    <Stack.Screen name="Home" component={Home} />
    <Stack.Screen name="Clean" component={Empty} />
    <Stack.Screen name="Form" component={Form} />
  </Stack.Navigator>
);

let date = 0;
const responseFor = (data: Record<string, unknown>, actionIdentifier = "default") => ({
  actionIdentifier,
  notification: { date: ++date, request: { identifier: `notice-${date}`, content: { data } } },
} as unknown as NotificationResponse);
const personalReminder = (uid = "u1") => responseFor({ personalBillSpace: "space-1", personalBillUser: uid });
// Programado por una versión que no guardaba de quién era.
const oldReminder = (spaceId = "space-1") => responseFor({ personalBillSpace: spaceId });
const householdReminder = (uid = "u1", spaceId = "home-1") =>
  responseFor({ householdBillSpace: spaceId, householdBillUser: uid, householdBillKey: "key" });

let tree: Tree;
let ref: any;
const app = (ready: boolean) => withSafeArea(
  <NavigationContainer ref={ref}>
    {ready ? <Root /> : null}
    <BankAlertNotificationHost introVisible={false} />
    <BillReminderNotificationHost />
  </NavigationContainer>,
);
const mount = async (ready = true) => {
  ref = createNavigationContainerRef<any>();
  await act(async () => { tree = renderer.create(app(ready)); });
  await flush();
};
const refresh = async (ready = true) => {
  await act(async () => tree.update(app(ready)));
  await flush();
};
const tap = async (response: NotificationResponse) => {
  await act(async () => mockTaps.forEach((listener) => listener(response)));
  await flush();
};
const activeSpace = () => useStore.getState().activeSpaceId;
const expectBills = () => {
  expect(ref.getCurrentRoute()).toMatchObject({ name: "Plan", params: { section: "bills" } });
  expect(hasText(tree, "section:bills")).toBe(true);
};

beforeEach(() => {
  mockLast = null;
  mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
  mockSpaces = { data: [personal, household], isLoading: false, error: null };
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: "space-1" });
  });
});
afterEach(() => act(() => tree.unmount()));

it("con la app abierta lleva a Pagos y vuelve a las pestañas existentes", async () => {
  await mount();
  await act(async () => ref.navigate("Clean"));
  await tap(personalReminder());
  expectBills();
  expect(ref.getRootState().routes.map(({ name }: any) => name)).toEqual(["Home"]);
  expect(activeSpace()).toBe("space-1");
});

it("en frío espera la sesión, los espacios y la navegación, y abre una sola vez", async () => {
  const response = householdReminder();
  mockLast = response;
  mockAuth.workspaceStatus = "loading";
  mockSpaces = { data: undefined, isLoading: true, error: null };
  await mount(false);
  expect(mockLast).toBeNull();
  mockAuth.workspaceStatus = "ready";
  await refresh(false);
  mockSpaces = { data: [personal, household], isLoading: false, error: null };
  await refresh(false);
  expect(activeSpace()).toBe("space-1");
  await refresh();
  expectBills();
  expect(activeSpace()).toBe("home-1");

  act(() => seedStore({ activeSpaceId: "space-1" }));
  await act(async () => ref.navigate("Home", { screen: "Inicio" }));
  await tap(response);
  expect(ref.getCurrentRoute()?.name).toBe("Inicio");
  expect(activeSpace()).toBe("space-1");
});

it("cambia al espacio del recordatorio si la persona pertenece a él", async () => {
  await mount();
  await tap(householdReminder());
  expectBills();
  expect(activeSpace()).toBe("home-1");
  await act(async () => ref.navigate("Home", { screen: "Inicio" }));
  await tap(personalReminder());
  expectBills();
  expect(activeSpace()).toBe("space-1");
});

it("si ya no pertenece al espacio abre Pagos en el actual", async () => {
  mockSpaces.data = [personal];
  await mount();
  await tap(householdReminder());
  expectBills();
  expect(activeSpace()).toBe("space-1");
});

it("un recordatorio de una versión anterior abre Pagos si es del Personal de la persona", async () => {
  act(() => seedStore({ activeSpaceId: "home-1" }));
  await mount();
  await tap(oldReminder());
  expectBills();
  expect(activeSpace()).toBe("space-1");
});

it.each([
  ["un espacio compartido, aunque esta también pertenezca a él", () => householdReminder("u2")],
  ["su Personal", () => personalReminder("u2")],
  ["su Personal con una versión anterior", () => oldReminder("space-of-u2")],
])("no hace nada con el recordatorio que otra cuenta programó en %s", async (_where, response) => {
  await mount();
  await tap(response());
  expect(ref.getCurrentRoute()?.name).toBe("Inicio");
  expect(activeSpace()).toBe("space-1");
});

it("con cambios sin guardar no toca el espacio hasta que la persona acepta salir", async () => {
  await mount();
  await act(async () => ref.navigate("Form"));
  await tap(householdReminder());
  expect(ref.getCurrentRoute()?.name).toBe("Form");
  expect(activeSpace()).toBe("space-1");
  await act(async () => tree.root.findByType(ConfirmDialog).props.onCancel());
  await flush();
  expect(ref.getCurrentRoute()?.name).toBe("Form");
  expect(activeSpace()).toBe("space-1");

  await tap(householdReminder());
  // Un segundo toque no sustituye al que está preguntando el diálogo.
  await tap(personalReminder());
  await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
  await flush();
  expectBills();
  expect(activeSpace()).toBe("home-1");
});

it("si la persona se queda, ir después a Pagos por su cuenta no cambia el espacio", async () => {
  await mount();
  await act(async () => ref.navigate("Form"));
  await tap(householdReminder());
  await act(async () => tree.root.findByType(ConfirmDialog).props.onCancel());
  await act(async () => ref.navigate("Home", { screen: "Plan", params: { section: "bills" } }, { pop: true }));
  await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
  await flush();
  expectBills();
  expect(activeSpace()).toBe("space-1");
});

it.each([
  ["sin sesión", { user: null, workspaceStatus: "loading" }],
  ["con otra cuenta", { user: { uid: "u2" }, workspaceStatus: "ready" }],
])("olvida el toque en espera si la app queda %s", async (_when, next) => {
  mockAuth.workspaceStatus = "error";
  await mount();
  await tap(householdReminder());
  mockAuth = next;
  await refresh();
  mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
  await refresh();
  expect(ref.getCurrentRoute()?.name).toBe("Inicio");
  expect(activeSpace()).toBe("space-1");
});

it("conserva el toque si se vuelve a montar antes de poder abrirlo", async () => {
  await mount(false);
  await tap(householdReminder());
  act(() => tree.unmount());
  await mount();
  expectBills();
  expect(activeSpace()).toBe("home-1");
});

it("solo atiende el toque de un recordatorio: las demás respuestas quedan intactas", async () => {
  mockLast = responseFor({});
  await mount();
  expect(mockLast).not.toBeNull();
  await tap(responseFor({ personalBillSpace: "space-1" }, "other-action"));
  expect(ref.getCurrentRoute()?.name).toBe("Inicio");
});
