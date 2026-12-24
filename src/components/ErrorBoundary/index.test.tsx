import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppButton } from "@/src/components/AppButton";
import { ErrorBoundary, screenErrorLayout } from "./index";

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};
let tree: renderer.ReactTestRenderer;
let failing: boolean;
const rendered = jest.fn();
let log: jest.SpyInstance;

function Fragile() {
  rendered();
  if (failing) throw new TypeError("Ana debe $ 50.000");
  return <Text>Contenido</Text>;
}

const mount = (content: React.ReactElement) => act(() => {
  tree = renderer.create(<SafeAreaProvider initialMetrics={metrics}>{content}</SafeAreaProvider>);
});
const texts = () => tree.root.findAllByType(Text).map((node) => node.props.children);
const retry = () => act(() => tree.root.findByType(AppButton).props.onPress());

beforeEach(() => {
  failing = true;
  rendered.mockClear();
  log = jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  act(() => tree.unmount());
  jest.restoreAllMocks();
});

it("explica el fallo y recupera la pantalla al volver a intentar", () => {
  mount(<ErrorBoundary where="la prueba"><Fragile /></ErrorBoundary>);
  expect(texts()).toEqual([
    "Algo salió mal",
    "No pudimos mostrar esta pantalla. Lo que ya guardaste sigue en tu cuenta.",
    "Volver a intentar",
  ]);
  failing = false;
  retry();
  expect(texts()).toEqual(["Contenido"]);
});

it("si vuelve a fallar, espera otro toque en lugar de reintentar sola", () => {
  mount(<ErrorBoundary where="la prueba"><Fragile /></ErrorBoundary>);
  const perAttempt = rendered.mock.calls.length;
  retry();
  expect(rendered).toHaveBeenCalledTimes(perAttempt * 2);
  expect(texts()).toContain("Algo salió mal");
});

it("registra dónde falló, sin el mensaje del error", () => {
  mount(<ErrorBoundary where="la prueba"><Fragile /></ErrorBoundary>);
  const own = log.mock.calls.filter(([message]) => String(message).startsWith("Falló"));
  expect(own).toEqual([["Falló la prueba: TypeError.", expect.stringContaining("Fragile")]]);
  expect(JSON.stringify(own)).not.toContain("50.000");
});

it("un fallo en una pantalla no cierra las demás", () => {
  const Tab = createBottomTabNavigator<{ Rota: undefined; Sana: undefined }>();
  const navigation = createNavigationContainerRef<{ Rota: undefined; Sana: undefined }>();
  mount(
    <NavigationContainer ref={navigation}>
      <Tab.Navigator screenLayout={screenErrorLayout} screenOptions={{ headerShown: false }}>
        <Tab.Screen name="Rota" component={Fragile} />
        <Tab.Screen name="Sana">{() => <Text>Otra pantalla</Text>}</Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>,
  );
  expect(texts()).toContain("Algo salió mal");
  expect(log.mock.calls.some(([message]) => message === "Falló la pantalla Rota: TypeError.")).toBe(true);
  act(() => navigation.navigate("Sana"));
  expect(texts()).toContain("Otra pantalla");
});
