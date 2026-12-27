import React from "react";
import { AppState, Platform, StyleSheet, Text, View, type AppStateStatus } from "react-native";
import renderer, { act } from "react-test-renderer";
import {
  createNavigationContainerRef, createNavigatorFactory, NavigationContainer, StackRouter, useNavigationBuilder, useRoute,
} from "@react-navigation/native";
import type { Space } from "@/src/models/Space";
import { DetectionInvite } from "./DetectionInvite";
import { AWAITING_ACCESS_MS } from "./detection/settings";
import { detectedDraftsChanged } from "./drafts/draftEvents";
import { saveDetectedDraft } from "./drafts/draftStore";
import { clearInviteDismissal } from "./inviteDismissal";
import { button, flush, hasText, makeSpace, press, texts, withSafeArea, type Tree } from "./test/bankAlertTestHelpers";

// Real consent record, drafts and React Navigation core, with a minimal navigator;
// only the platform and the storage are fake.

const mockSecure = new Map<string, string>();
let mockSecureRead: (key: string) => Promise<string | null>;
jest.mock("expo-secure-store", () => ({
  getItemAsync: (key: string) => mockSecureRead(key),
  setItemAsync: async (key: string, value: string) => { mockSecure.set(key, value); },
  deleteItemAsync: async (key: string) => { mockSecure.delete(key); },
}));
jest.mock("expo-notifications", () => ({}));

const mockLocal = new Map<string, string>();
let mockLocalFails: "read" | "write" | undefined;
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => { if (mockLocalFails === "read") throw new Error("disk"); return mockLocal.get(key) ?? null; },
    setItem: async (key: string, value: string) => { if (mockLocalFails === "write") throw new Error("disk"); mockLocal.set(key, value); },
    removeItem: async (key: string) => { mockLocal.delete(key); },
  },
}));

const mockNative = { available: ["push"], enabled: [] as string[], installed: [] as string[], fails: false };
const mockSetChannelEnabled = jest.fn();
jest.mock("../../../modules/bank-alerts", () => ({
  isChannelAvailable: (channel: string) => mockNative.available.includes(channel),
  isChannelEnabled: (channel: string) => mockNative.enabled.includes(channel),
  installedPushSources: () => { if (mockNative.fails) throw new Error("native"); return mockNative.installed; },
  setChannelEnabled: (...args: unknown[]) => mockSetChannelEnabled(...args),
}));

let mockUid = "u1";
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: mockUid } }) }));
let mockSpace: Space | undefined;
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: mockSpace ? { space: mockSpace, role: "owner" } : null }),
}));

const TITLE = "Detecta tus movimientos automáticamente";
const TEXT = "Platario puede leer las notificaciones de tu banco y dejar los movimientos en «Por revisar».";
const DETECTION_KEY = "bankAlertDetection.v1";
const DISMISSED_KEY = "easy-expenses:bank-alert-invite:u1";

/* eslint-disable @typescript-eslint/no-explicit-any */
const Stack = createNavigatorFactory(({ children }: any) => {
  const { state, descriptors, NavigationContent } = useNavigationBuilder(StackRouter, { children }) as any;
  return <NavigationContent>{state.routes.map((route: any) => <View key={route.key}>{descriptors[route.key].render()}</View>)}</NavigationContent>;
})() as any;
let mockTray: string | undefined;
let mockHidden = false;
const Movimientos = () => <DetectionInvite traySpaceId={mockTray} hidden={mockHidden} />;
const Detection = () => <Text>{`detection:${JSON.stringify(useRoute().params)}`}</Text>;
const app = (ref: any) => withSafeArea(
  <NavigationContainer ref={ref}>
    <Stack.Navigator>
      <Stack.Screen name="Movimientos">{() => <Movimientos />}</Stack.Screen>
      <Stack.Screen name="BankAlertDetection" component={Detection} />
    </Stack.Navigator>
  </NavigationContainer>,
);

let ref: any;
let tree: Tree;
let platform: jest.ReplaceProperty<typeof Platform.OS>;
const appState = new Set<(state: AppStateStatus) => void>();

const mount = async () => {
  ref = createNavigationContainerRef<any>();
  await act(async () => { tree = renderer.create(app(ref)); });
  await flush();
};
const update = async () => { await act(async () => tree.update(app(ref))); await flush(); };
const remount = async () => { act(() => tree.unmount()); await mount(); };
const foreground = async () => { await act(async () => [...appState].forEach((listener) => listener("active"))); await flush(); };
const shown = () => hasText(tree, TITLE);
const record = (fields: object, uid = "u1") => mockSecure.set(DETECTION_KEY, JSON.stringify({
  uid, spaceId: "space-1", timezone: "America/Bogota", channels: {}, ...fields,
}));
const awaiting = (since: number) => record({ awaitingAccess: { push: { version: "v2", acceptedAt: 1, since } } });
const saveDraft = () => saveDetectedDraft({
  uid: "u1", spaceId: "space-1", draft: { civilDate: "2026-12-03", civilTime: "10:15", amountMinor: 4_000, merchant: "TIENDA QA" },
});

beforeEach(async () => {
  mockSecure.clear();
  mockSecureRead = async (key) => mockSecure.get(key) ?? null;
  mockLocalFails = undefined;
  // Also forgets what this process remembers.
  await clearInviteDismissal("u1");
  mockLocal.clear();
  Object.assign(mockNative, { available: ["push"], enabled: [], installed: ["com.nu.production"], fails: false });
  mockSetChannelEnabled.mockClear();
  mockUid = "u1";
  mockSpace = makeSpace();
  mockTray = undefined;
  mockHidden = false;
  platform = jest.replaceProperty(Platform, "OS", "android");
  appState.clear();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appState.add(listener);
    return { remove: () => { appState.delete(listener); } } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  act(() => tree.unmount());
  expect(appState.size).toBe(0);
  // The invitation only looks: it never starts, completes or stops a channel.
  expect(mockSetChannelEnabled).not.toHaveBeenCalled();
  platform.restore();
  jest.restoreAllMocks();
});

it("aparece con todas las condiciones, con el título como encabezado y botones de 48 dp", async () => {
  await mount();
  expect(shown()).toBe(true);
  expect(hasText(tree, TEXT)).toBe(true);
  expect(tree.root.findAllByType(Text).find(({ props }) => props.children === TITLE)?.props.accessibilityRole).toBe("header");
  for (const title of ["Activar", "Ahora no"]) {
    const target = button(tree, title)!.findAll(({ props }) => props.accessibilityRole === "button" && props.style)[0];
    const style = typeof target.props.style === "function" ? target.props.style({ pressed: false }) : target.props.style;
    expect(StyleSheet.flatten(style).minHeight).toBeGreaterThanOrEqual(48);
  }
});

it.each<[string, () => void]>([
  ["en iOS", () => { platform.replaceValue("ios"); }],
  ["en un Hogar", () => { mockSpace = makeSpace({ type: "household" }); }],
  ["en otra moneda", () => { mockSpace = makeSpace({ baseCurrency: "USD" }); }],
  ["sin espacio activo todavía", () => { mockSpace = undefined; }],
  ["si esta versión no incluye el canal", () => { mockNative.available = []; }],
  ["sin bancos instalados", () => { mockNative.installed = []; }],
  ["si lo instalado no está en la lista", () => { mockNative.installed = ["com.example.other"]; }],
  ["con notificaciones aceptadas", () => record({ channels: { push: { version: "v2", acceptedAt: 1 } } })],
  ["con SMS aceptado", () => record({ channels: { sms: { version: "v1", acceptedAt: 1 } } })],
  ["esperando el acceso de Android desde hace menos de 24 horas", () => awaiting(Date.now() - AWAITING_ACCESS_MS + 60_000)],
  ["con un canal encendido en el teléfono", () => { mockNative.enabled = ["sms"]; }],
  ["si falla la lectura del consentimiento o los borradores", () => { mockSecureRead = async () => { throw new Error("keystore"); }; }],
  ["si solo falla la lectura de los borradores", () => {
    mockSecureRead = async (key) => { if (key !== DETECTION_KEY) throw new Error("keystore"); return null; };
  }],
  ["si falla la lectura del descarte", () => { mockLocalFails = "read"; }],
  ["si falla el módulo nativo", () => { mockNative.fails = true; }],
  ["mientras piden abrir la bandeja", () => { mockTray = "space-1"; }],
  ["si ya se descartó", () => { mockLocal.set(DISMISSED_KEY, "1"); }],
])("no aparece %s", async (_case, arrange) => {
  arrange();
  await mount();
  expect(texts(tree)).toEqual([]);
});

it("aparece si el registro es de otra cuenta o no tiene canales", async () => {
  record({ channels: { push: { version: "v2", acceptedAt: 1 } } }, "u2");
  await mount();
  expect(shown()).toBe(true);
  record({});
  await remount();
  expect(shown()).toBe(true);
});

it.each([
  ["de hace más de 24 horas", () => Date.now() - AWAITING_ACCESS_MS - 1],
  ["con fecha futura", () => Date.now() + 60_000],
])("aparece con una espera del acceso %s", async (_case, since) => {
  awaiting(since());
  await mount();
  expect(shown()).toBe(true);
});

it("no muestra nada mientras se lee el estado", async () => {
  let answer!: (value: null) => void;
  const pending = new Promise<null>((resolve) => { answer = resolve; });
  mockSecureRead = () => pending;
  await mount();
  expect(texts(tree)).toEqual([]);
  await act(async () => answer(null));
  await flush();
  expect(shown()).toBe(true);
});

it("se oculta mientras hay borradores por revisar", async () => {
  await mount();
  await saveDraft();
  await act(async () => detectedDraftsChanged());
  await flush();
  expect(shown()).toBe(false);
  mockSecure.delete("bankAlertDrafts.v1");
  await act(async () => detectedDraftsChanged());
  await flush();
  expect(shown()).toBe(true);
});

it("«Ahora no» la oculta también al volver a montar, solo para esa cuenta", async () => {
  await mount();
  await press(tree, "Ahora no");
  expect(texts(tree)).toEqual([]);
  expect([...mockLocal.keys()]).toEqual([DISMISSED_KEY]);
  await foreground();
  expect(shown()).toBe(false);
  await remount();
  expect(shown()).toBe(false);
  mockUid = "u2";
  await update();
  expect(shown()).toBe(true);
});

it("«Ahora no» la oculta aunque no se pueda guardar, también al volver a montar", async () => {
  mockLocalFails = "write";
  await mount();
  await press(tree, "Ahora no");
  expect(shown()).toBe(false);
  await remount();
  expect(shown()).toBe(false);
});

it("«Activar» abre la divulgación, y al volver con la detección activada desaparece", async () => {
  await mount();
  await press(tree, "Activar");
  expect(ref.getCurrentRoute()).toMatchObject({ name: "BankAlertDetection", params: { openDisclosure: true } });
  record({ channels: { push: { version: "v2", acceptedAt: 1 } } });
  mockNative.enabled = ["push"];
  await act(async () => ref.goBack());
  await flush();
  expect(ref.getCurrentRoute().name).toBe("Movimientos");
  expect(texts(tree)).toEqual([]);
});

it("al volver de activarla no aparece ni un instante mientras comprueba", async () => {
  await mount();
  await press(tree, "Activar");
  expect(shown()).toBe(false);
  let answer!: (value: string | null) => void;
  mockSecureRead = () => new Promise((resolve) => { answer = resolve; });
  await act(async () => ref.goBack());
  await flush();
  expect(ref.getCurrentRoute().name).toBe("Movimientos");
  expect(texts(tree)).toEqual([]);
  record({ channels: { push: { version: "v2", acceptedAt: 1 } } });
  await act(async () => answer(mockSecure.get(DETECTION_KEY)!));
  await flush();
  expect(texts(tree)).toEqual([]);
});

it("oculta por la lista no cuenta como descarte y vuelve sin leer de nuevo", async () => {
  await mount();
  const read = jest.spyOn(mockLocal, "get");
  mockHidden = true;
  await update();
  expect(texts(tree)).toEqual([]);
  mockHidden = false;
  // Without waiting for any read.
  act(() => tree.update(app(ref)));
  expect(shown()).toBe(true);
  expect(read).not.toHaveBeenCalled();
  expect(mockLocal.size).toBe(0);
});

it("sigue ahí al volver sin haberla activado", async () => {
  await mount();
  await press(tree, "Activar");
  await act(async () => ref.goBack());
  await flush();
  expect(shown()).toBe(true);
});

it("vuelve a comprobar al regresar a la app", async () => {
  mockNative.installed = [];
  await mount();
  expect(shown()).toBe(false);
  mockNative.installed = ["com.nequi.MobileApp"];
  await foreground();
  expect(shown()).toBe(true);
  mockSecureRead = async () => { throw new Error("keystore"); };
  await foreground();
  expect(shown()).toBe(false);
});

it("una respuesta tardía de una comprobación anterior no gana", async () => {
  const late: (() => void)[] = [];
  const realGet = mockLocal.get.bind(mockLocal);
  await mount();
  // The first check hangs on the dismissal; the second finds the channel on.
  const hang = jest.spyOn(mockLocal, "get").mockImplementationOnce(() => new Promise<null>((resolve) => { late.push(() => resolve(null)); }) as never)
    .mockImplementation(realGet);
  await foreground();
  mockNative.enabled = ["push"];
  await foreground();
  expect(shown()).toBe(false);
  await act(async () => late.forEach((answer) => answer()));
  await flush();
  expect(hang).toHaveBeenCalled();
  expect(shown()).toBe(false);
});

it("la respuesta de la cuenta anterior no se muestra en la nueva", async () => {
  let answer!: (value: null) => void;
  jest.spyOn(mockLocal, "get").mockImplementationOnce(() => new Promise<null>((resolve) => { answer = resolve; }) as never);
  await mount();
  mockUid = "u2";
  mockLocal.set("easy-expenses:bank-alert-invite:u2", "1");
  await update();
  await act(async () => answer(null));
  await flush();
  expect(texts(tree)).toEqual([]);
});

it("al cambiar de cuenta sin desmontar no hereda ni lo mostrado ni el descarte", async () => {
  await mount();
  expect(shown()).toBe(true);
  let answer!: (value: null) => void;
  jest.spyOn(mockLocal, "get").mockImplementationOnce(() => new Promise<null>((resolve) => { answer = resolve; }) as never);
  mockUid = "u2";
  await update();
  expect(texts(tree)).toEqual([]);
  await act(async () => answer(null));
  await flush();
  expect(shown()).toBe(true);

  mockUid = "u1";
  await update();
  await press(tree, "Ahora no");
  mockUid = "u2";
  await update();
  expect(shown()).toBe(true);
});
