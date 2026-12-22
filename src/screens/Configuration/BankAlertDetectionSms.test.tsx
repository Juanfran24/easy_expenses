import React from "react";
import { AppState, Linking, PermissionsAndroid, Platform, Switch, type AppStateStatus } from "react-native";
import { act } from "react-test-renderer";
import { flush, hasText, makeSpace, press, render, type Tree } from "@/src/features/bank-alerts/test/bankAlertTestHelpers";
import BankAlertDetection from "./BankAlertDetection";

// The SMS channel: its runtime permission dialog and what happens without it.

const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  __esModule: true,
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
jest.mock("expo-notifications", () => ({ dismissNotificationAsync: async () => undefined }));

const mockCapturing = new Set<string>();
jest.mock("../../../modules/bank-alerts", () => ({
  isChannelAvailable: (channel: string) => channel === "sms",
  isChannelEnabled: (channel: string) => mockCapturing.has(channel),
  hasNotificationAccess: () => false,
  openNotificationAccessSettings: async () => undefined,
  setChannelEnabled: (channel: string, enabled: boolean) => {
    if (enabled) mockCapturing.add(channel);
    else mockCapturing.delete(channel);
  },
  installedPushSources: () => [],
  enabledPushSources: () => [],
  setPushSources: () => undefined,
}));
jest.mock("@react-navigation/native", () => ({ useRoute: () => ({ params: undefined }) }));

const mockSteps: string[] = [];
jest.mock("@/src/features/privacy-consent/repository", () => ({
  recordBankAlertConsent: async (channel: string) => { mockSteps.push(`consent ${channel}`); },
}));
jest.mock("@/src/database", () => ({ auth: { currentUser: { uid: "u1" } } }));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
const mockSpace = makeSpace();
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: { space: mockSpace, role: "owner" } }),
}));
jest.mock("@/src/features/notifications/hooks/useNotificationPermission", () => ({
  useNotificationPermission: () => ({ data: { status: "granted" } }),
}));
jest.mock("@/src/utils", () => ({ Navigation: () => ({ goBack: jest.fn() }) }));

const RECEIVE_SMS = "android.permission.RECEIVE_SMS";
const MISSING = "Falta el permiso de Android";

let tree: Tree;
let platform: jest.ReplaceProperty<typeof Platform.OS>;
let granted: boolean;
let openSettings: jest.SpyInstance;
const appStateListeners = new Set<(state: AppStateStatus) => void>();

const answerDialogWith = (answer: "granted" | "denied" | "never_ask_again") =>
  jest.spyOn(PermissionsAndroid, "request").mockImplementation(async (permission) => {
    mockSteps.push(`dialog ${permission} capturing=${mockCapturing.size}`);
    granted = answer === "granted";
    return answer;
  });
const openDisclosure = async () => {
  tree = await render(<BankAlertDetection />);
  await act(async () => tree.root.findByType(Switch).props.onValueChange(true));
  await flush();
};
const accept = async () => { await press(tree, "Activar"); await flush(); };
const returnToApp = async () => {
  await act(async () => appStateListeners.forEach((listener) => listener("active")));
  await flush();
};

beforeEach(() => {
  mockStore.clear();
  mockCapturing.clear();
  mockSteps.length = 0;
  granted = false;
  platform = jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(PermissionsAndroid, "check").mockImplementation(async (permission) => permission === RECEIVE_SMS && granted);
  openSettings = jest.spyOn(Linking, "openSettings").mockReset().mockResolvedValue(undefined);
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(async () => {
  await act(async () => tree.unmount());
  platform.restore();
  jest.restoreAllMocks();
});

describe("canal SMS", () => {
  it("pide el permiso solo después de aceptar la divulgación y activa el canal", async () => {
    answerDialogWith("granted");
    await openDisclosure();
    expect(mockSteps).toEqual([]);
    await accept();
    expect(mockSteps).toEqual(["consent sms", `dialog ${RECEIVE_SMS} capturing=0`]);
    expect(hasText(tree, "Activada")).toBe(true);
    expect([...mockCapturing]).toEqual(["sms"]);
    expect(openSettings).not.toHaveBeenCalled();
  });

  it.each(["denied", "never_ask_again"] as const)(
    "con la respuesta %s no captura ni abre Ajustes por su cuenta, pero lo ofrece", async (answer) => {
      const request = answerDialogWith(answer);
      await openDisclosure();
      await accept();
      expect(hasText(tree, MISSING)).toBe(true);
      expect(mockCapturing.size).toBe(0);
      expect(openSettings).not.toHaveBeenCalled();

      await press(tree, "Abrir Ajustes");
      await flush();
      expect(openSettings).toHaveBeenCalledTimes(1);
      expect(request).toHaveBeenCalledTimes(1);

      granted = true;
      await returnToApp();
      expect(hasText(tree, "Activada")).toBe(true);
      expect([...mockCapturing]).toEqual(["sms"]);
    });

  it("si Android no abre Ajustes explica dónde dar el permiso de SMS", async () => {
    answerDialogWith("denied");
    await openDisclosure();
    await accept();
    openSettings.mockRejectedValue(new Error("no activity"));
    await press(tree, "Abrir Ajustes");
    await flush();
    expect(hasText(tree, "No pudimos pedir el permiso de SMS. Actívalo en Ajustes de Android, en los permisos de Easy Expenses.")).toBe(true);
  });
});
