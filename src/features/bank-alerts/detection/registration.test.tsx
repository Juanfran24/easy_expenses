import React from "react";
import { AppRegistry, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import * as SplashScreen from "expo-splash-screen";
import "../../../../index.js";
import { listDetectedDrafts } from "../drafts/draftStore";
import { enableChannel } from "./settings";

// The real entry file and the real task, with the app itself replaced. The tests
// run in order, like a cold alert followed by opening the app in the same runtime.
// The first import of the entry prepares the platform, before the rest of it runs.
jest.mock("@expo/metro-runtime", () => {
  const reactNative = jest.requireActual<typeof import("react-native")>("react-native");
  jest.replaceProperty(reactNative.Platform, "OS", "android");
  jest.spyOn(reactNative.AppRegistry, "registerHeadlessTask").mockImplementation(() => undefined);
  jest.spyOn(reactNative.AppRegistry, "registerComponent");
  return {};
});
const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
jest.mock("expo-notifications", () => ({ getPermissionsAsync: async () => ({ granted: false }) }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(async () => true) }));
const mockAppLoaded = jest.fn();
jest.mock("../../../app", () => {
  mockAppLoaded();
  const { Text: MockText } = jest.requireActual<typeof import("react-native")>("react-native");
  return { __esModule: true, default: (props: { greeting: string }) => <MockText>{props.greeting}</MockText> };
});

const loadedFiles = () => Object.keys(require.cache).map((file) => file.replace(/\\/g, "/"));

it("registra en Android la tarea que lanza el módulo nativo y retiene el splash, sin cargar la app", () => {
  // Same name as TASK_NAME in BankAlertTaskService.kt.
  expect(jest.mocked(AppRegistry.registerHeadlessTask).mock.calls.map(([name]) => name)).toEqual(["BankAlertTask"]);
  expect(SplashScreen.preventAutoHideAsync).toHaveBeenCalledTimes(1);
  expect(mockAppLoaded).not.toHaveBeenCalled();
});

it("una alerta en frío crea el borrador sin cargar la app, src/database ni Firebase", async () => {
  await enableChannel({ uid: "u1", spaceId: "s1", timezone: "America/Bogota" }, "push");
  const [, provider] = jest.mocked(AppRegistry.registerHeadlessTask).mock.calls[0];
  await provider()({
    channel: "push",
    text: "Te enviaron plata por Bre-B\nTe enviaron $4.000. Entra a tu app y revisa tu saldo.",
    receivedAt: Date.now(),
    receptionKey: "r1",
    sourceKey: "nequi",
  });
  expect(await listDetectedDrafts("u1", "s1")).toHaveLength(1);

  const files = loadedFiles();
  // Proves that the list really holds what the task imports.
  expect(files.some((file) => file.endsWith("/src/features/bank-alerts/detection/task.ts"))).toBe(true);
  expect(files.filter((file) => /\/src\/(?:app|database|context|data)\/|\/node_modules\/@?firebase\//.test(file))).toEqual([]);
  expect(mockAppLoaded).not.toHaveBeenCalled();
});

it("abrir la app después monta la raíz con sus propiedades y la carga una sola vez", async () => {
  const main = jest.mocked(AppRegistry.registerComponent).mock.calls.filter(([name]) => name === "main").at(-1)!;
  const Root = main[1]() as React.ComponentType<{ greeting: string }>;
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<Root greeting="hola" />); });
  const mounted = tree.root.findByType(Text);
  await act(async () => { tree.update(<Root greeting="otra vez" />); });
  expect(tree.root.findByType(Text)).toBe(mounted);
  expect(mounted.props.children).toBe("otra vez");
  expect(mockAppLoaded).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});
