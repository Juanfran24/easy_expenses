import { AppRegistry } from "react-native";
import "../../../../index.js";
import { handleBankAlert } from "./task";

// The real entry file, with the app itself replaced: only what it registers matters.
// Its first import prepares the platform, before the rest of the file runs.
jest.mock("@expo/metro-runtime", () => {
  const reactNative = jest.requireActual<typeof import("react-native")>("react-native");
  jest.replaceProperty(reactNative.Platform, "OS", "android");
  jest.spyOn(reactNative.AppRegistry, "registerHeadlessTask").mockImplementation(() => undefined);
  return {};
});
jest.mock("expo", () => ({ registerRootComponent: jest.fn(), requireOptionalNativeModule: () => null }));
jest.mock("../../../app", () => ({ __esModule: true, default: () => null }));
jest.mock("./task", () => ({ handleBankAlert: jest.fn() }));

it("la entrada de la app registra en Android la tarea que lanza el módulo nativo", () => {
  const calls = jest.mocked(AppRegistry.registerHeadlessTask).mock.calls;
  // Same name as TASK_NAME in BankAlertTaskService.kt.
  expect(calls.map(([name]) => name)).toEqual(["BankAlertTask"]);
  expect(calls[0][1]()).toBe(handleBankAlert);
});
