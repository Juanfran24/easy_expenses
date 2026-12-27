import React from "react";
import { Platform, Text, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import type { NotificationResponse } from "expo-notifications";
import {
  createNavigatorFactory, NavigationContainer, StackRouter, TabRouter, useNavigation, useNavigationBuilder, useRoute,
  createNavigationContainerRef,
} from "@react-navigation/native";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import type { UserSpace } from "@/src/features/spaces";
import { BankAlertNotificationHost } from "./BankAlertNotificationHost";
import { flush, hasText, makeSpace, press, withSafeArea, type Tree } from "./test/bankAlertTestHelpers";

// The tray notice with the real React Navigation core and minimal navigators:
// same route names as the app, no native screens.

let mockTap: ((response: NotificationResponse) => void) | undefined;
let mockLast: NotificationResponse | null = null;
jest.mock("expo-secure-store", () => ({ getItemAsync: async () => null }));
jest.mock("expo-notifications", () => ({
  DEFAULT_ACTION_IDENTIFIER: "default",
  getLastNotificationResponse: () => mockLast,
  clearLastNotificationResponse: () => { mockLast = null; },
  addNotificationResponseReceivedListener: (listener: typeof mockTap) => {
    mockTap = listener;
    return { remove: () => { mockTap = undefined; } };
  },
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" }, workspaceStatus: "ready" }),
}));
let mockActiveSpace: UserSpace;
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: mockActiveSpace, isLoading: false, error: null }),
}));
jest.mock("./BankAlertReview", () => ({ BankAlertReview: () => null }));

/* eslint-disable @typescript-eslint/no-explicit-any */
const navigatorOf = (router: any) => createNavigatorFactory(({ children }: any) => {
  const { state, descriptors, NavigationContent } = useNavigationBuilder(router, { children }) as any;
  return <NavigationContent>{state.routes.map((route: any) => <View key={route.key}>{descriptors[route.key].render()}</View>)}</NavigationContent>;
})() as any;
const Stack = navigatorOf(StackRouter);
const Tab = navigatorOf(TabRouter);
let mockDirty = false;
const Movimientos = () => <Text>{`tray:${(useRoute().params as any)?.bankAlertTray ?? "none"}`}</Text>;
const Inicio = () => null;
const Form = () => {
  const [value, setValue] = React.useState("a");
  React.useEffect(() => { if (mockDirty) setValue("b"); }, []);
  return useDiscardChanges(useNavigation() as any, [value]).dialog;
};
const Home = () => <Tab.Navigator><Tab.Screen name="Inicio" component={Inicio} /><Tab.Screen name="Movimientos" component={Movimientos} /></Tab.Navigator>;
const Root = () => <Stack.Navigator><Stack.Screen name="Home" component={Home} /><Stack.Screen name="Form" component={Form} /></Stack.Navigator>;

let date = 0;
const trayResponse = () => ({
  actionIdentifier: "default",
  notification: { date: ++date, request: { identifier: "bank-alerts", content: { data: { bankAlertTray: true } } } },
} as unknown as NotificationResponse);
const app = (ref: any, ready = true) => withSafeArea(
  <NavigationContainer ref={ref}>{ready ? <Root /> : null}<BankAlertNotificationHost introVisible={false} /></NavigationContainer>,
);
const mount = async (ref: any, ready = true) => {
  let tree!: Tree;
  await act(async () => { tree = renderer.create(app(ref, ready)); });
  await flush();
  return tree;
};
const tap = async () => { await act(async () => mockTap!(trayResponse())); await flush(); };

let platform: jest.ReplaceProperty<typeof Platform.OS>;
let tree: Tree;
beforeEach(() => {
  mockDirty = false;
  mockLast = null;
  mockActiveSpace = { space: makeSpace(), role: "owner" };
  platform = jest.replaceProperty(Platform, "OS", "android");
});
afterEach(() => { act(() => tree.unmount()); platform.restore(); });

it("vivo: abre Movimientos con la bandeja y vuelve a la pestaña existente", async () => {
  const ref = createNavigationContainerRef<any>();
  tree = await mount(ref);
  await act(async () => ref.navigate("Form"));
  await tap();
  expect(ref.getCurrentRoute()).toMatchObject({ name: "Movimientos", params: { bankAlertTray: "space-1" } });
  expect(ref.getRootState().routes.map(({ name }: any) => name)).toEqual(["Home"]);
  expect(hasText(tree, "tray:space-1")).toBe(true);
});

it("en frío espera a que exista la navegación", async () => {
  const ref = createNavigationContainerRef<any>();
  mockLast = trayResponse();
  tree = await mount(ref, false);
  expect(ref.isReady()).toBe(false);
  await act(async () => tree.update(app(ref)));
  await flush();
  expect(ref.getCurrentRoute()).toMatchObject({ name: "Movimientos", params: { bankAlertTray: "space-1" } });
});

it("conserva el toque múltiple si el host se vuelve a montar antes de poder abrirlo", async () => {
  const ref = createNavigationContainerRef<any>();
  tree = await mount(ref, false);
  await tap();
  act(() => tree.unmount());
  const next = createNavigationContainerRef<any>();
  tree = await mount(next);
  expect(next.getCurrentRoute()?.name).toBe("Movimientos");
});

it("con cambios sin guardar pregunta antes de salir, y cancelar olvida la petición", async () => {
  mockDirty = true;
  const ref = createNavigationContainerRef<any>();
  tree = await mount(ref);
  await act(async () => ref.navigate("Form"));
  await tap();
  expect(ref.getCurrentRoute()?.name).toBe("Form");
  await act(async () => tree.root.findByType(ConfirmDialog).props.onCancel());
  expect(ref.getCurrentRoute()?.name).toBe("Form");
  expect(hasText(tree, "tray:space-1")).toBe(false);

  await tap();
  await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
  await flush();
  expect(ref.getCurrentRoute()).toMatchObject({ name: "Movimientos", params: { bankAlertTray: "space-1" } });
});

it("en un Hogar no navega", async () => {
  mockActiveSpace = { space: makeSpace({ id: "home-1", type: "household" }), role: "owner" };
  const ref = createNavigationContainerRef<any>();
  tree = await mount(ref);
  await tap();
  expect(ref.getCurrentRoute()?.name).toBe("Inicio");
  expect(hasText(tree, "Esta alerta está en tu espacio Personal")).toBe(true);
  await press(tree, "Entendido");
});
