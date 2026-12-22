import React from "react";
import { AppState, Platform, Switch, type AppStateStatus } from "react-native";
import { act } from "react-test-renderer";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { BankAlertNotificationHost } from "@/src/features/bank-alerts/BankAlertNotificationHost";
import { CHANNEL_ACCESS } from "@/src/features/bank-alerts/detection/access";
import { readDetection } from "@/src/features/bank-alerts/detection/settings";
import { clearDetectedDrafts, listDetectedDrafts, saveDetectedDraft } from "@/src/features/bank-alerts/drafts/draftStore";
import { button, flush, hasText, makeSpace, press, render, withSafeArea, type Tree } from "@/src/features/bank-alerts/test/bankAlertTestHelpers";
import type { Space } from "@/src/models/Space";
import BankAlertDetection from "./BankAlertDetection";

// Real consent record, drafts and notice; only the platform and the network are fake.

const mockStore = new Map<string, string>();
let mockStoreFails = false;
jest.mock("expo-secure-store", () => ({
  __esModule: true,
  getItemAsync: async (key: string) => { if (mockStoreFails) throw new Error("keystore"); return mockStore.get(key) ?? null; },
  setItemAsync: async (key: string, value: string) => { if (mockStoreFails) throw new Error("keystore"); mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
const mockDismiss = jest.fn(async (_id: string) => undefined);
jest.mock("expo-notifications", () => ({
  dismissNotificationAsync: (id: string) => mockDismiss(id),
  getLastNotificationResponse: () => null,
  addNotificationResponseReceivedListener: () => ({ remove: () => undefined }),
}));

const mockNative = {
  available: ["push"], enabled: new Set<string>(), access: true, stuck: false,
  openSettings: jest.fn(async () => undefined),
};
jest.mock("../../../modules/bank-alerts", () => ({
  isChannelAvailable: (channel: string) => mockNative.available.includes(channel),
  isChannelEnabled: (channel: string) => mockNative.enabled.has(channel),
  hasNotificationAccess: () => mockNative.access,
  openNotificationAccessSettings: () => mockNative.openSettings(),
  setChannelEnabled: (channel: string, enabled: boolean) => {
    if (mockNative.stuck) throw new Error("disk");
    if (enabled) mockNative.enabled.add(channel);
    else mockNative.enabled.delete(channel);
  },
}));

const mockRecord = jest.fn();
jest.mock("firebase/functions", () => ({
  httpsCallable: (_functions: unknown, name: string) => (data: unknown) => mockRecord(name, data),
}));
jest.mock("@/src/data/firebase/householdFunctions", () => ({ getHouseholdFunctions: () => ({}) }));

const mockSession = { uid: "u1" };
jest.mock("@/src/database", () => ({ auth: { get currentUser() { return mockSession; } } }));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" }, workspaceStatus: "ready" }),
}));
let mockSpace: Space | undefined;
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: mockSpace ? { space: mockSpace, role: "owner" } : null }),
}));
let mockPermission: string | undefined;
jest.mock("@/src/features/notifications/hooks/useNotificationPermission", () => ({
  useNotificationPermission: () => ({ data: mockPermission ? { status: mockPermission } : undefined }),
}));
jest.mock("@/src/utils", () => ({ Navigation: () => ({ goBack: jest.fn() }) }));
jest.mock("@/src/features/bank-alerts/BankAlertReview", () => ({ BankAlertReview: () => null }));

const PUSH_TEXT = "Easy Expenses leerá las notificaciones de Nu y Nequi para detectar compras y transferencias, incluso con la app cerrada. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Solo se registra lo que tú confirmes.";
const SMS_TEXT = "Easy Expenses recibirá los SMS nuevos para detectar alertas de tu banco, incluso con la app cerrada. No lee tus mensajes anteriores. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Solo se registra lo que tú confirmes.";
const CONSENT_ERROR = "No pudimos registrar tu autorización. Revisa tu conexión e inténtalo de nuevo.";
const NO_NOTICES = "Las alertas aparecerán en Por revisar, pero no recibirás avisos.";
const MISSING = "Falta el permiso de Android";
const KEY = "bankAlertDetection.v1";

let tree: Tree;
let platform: jest.ReplaceProperty<typeof Platform.OS>;
const appStateListeners = new Set<(state: AppStateStatus) => void>();

const store = (channels: string[] = ["push"], uid = "u1") => mockStore.set(KEY, JSON.stringify({
  uid, spaceId: "space-1", timezone: "America/Bogota",
  channels: Object.fromEntries(channels.map((channel) => [channel, { version: "v1", acceptedAt: 1_000 }])),
}));
const activated = (channels: string[] = ["push"]) => {
  store(channels);
  channels.forEach((channel) => mockNative.enabled.add(channel));
};
const mount = async () => { tree = await render(<BankAlertDetection />); };
const update = async () => { await act(async () => tree.update(withSafeArea(<BankAlertDetection />))); await flush(); };
const foreground = async () => {
  await act(async () => [...appStateListeners].forEach((listener) => listener("active")));
  await flush();
};
const toggle = async (value: boolean, index = 0) => {
  await act(async () => tree.root.findAllByType(Switch)[index].props.onValueChange(value));
  await flush();
};
const saveDraft = () => saveDetectedDraft({
  uid: "u1", spaceId: "space-1", draft: { amountMinor: 1_000, civilDate: "2026-12-21" } as never,
});
const consents = async () => Object.keys((await readDetection())?.channels ?? {});
const capturing = () => [...mockNative.enabled];

beforeEach(async () => {
  mockStoreFails = false;
  mockStore.clear();
  await clearDetectedDrafts({ exceptUid: undefined });
  Object.assign(mockNative, { available: ["push"], access: true, stuck: false });
  mockNative.enabled.clear();
  mockNative.openSettings.mockReset().mockResolvedValue(undefined);
  mockDismiss.mockClear();
  mockRecord.mockReset().mockImplementation(async (_name, { kind, version }) => ({ data: { kind, version } }));
  mockSession.uid = "u1";
  mockSpace = makeSpace();
  mockPermission = "granted";
  platform = jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(AppState, "addEventListener").mockImplementation((type, listener) => {
    if (type === "change") appStateListeners.add(listener);
    return { remove: () => { appStateListeners.delete(listener); } } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  act(() => tree.unmount());
  platform.restore();
  jest.restoreAllMocks();
  expect(appStateListeners.size).toBe(0);
});

describe("estado", () => {
  it("«Activada» exige consentimiento, captura nativa y acceso de Android", async () => {
    activated();
    await mount();
    expect(hasText(tree, "Activada")).toBe(true);
    expect(tree.root.findByType(Switch).props.value).toBe(true);
  });

  it.each([
    ["no hay consentimiento", () => { mockNative.enabled.add("push"); }],
    ["la captura nativa está apagada", () => store()],
    ["el consentimiento es de otra cuenta", () => { store(["push"], "u2"); mockNative.enabled.add("push"); }],
  ])("«Desactivada» si %s", async (_case, prepare) => {
    prepare();
    await mount();
    expect(hasText(tree, "Desactivada")).toBe(true);
    expect(tree.root.findByType(Switch).props.value).toBe(false);
  });

  it("si no se puede leer el registro aparece desactivada y deja de capturar", async () => {
    activated();
    mockStoreFails = true;
    await mount();
    expect(hasText(tree, "Desactivada")).toBe(true);
    expect(capturing()).toEqual([]);
  });

  it("al volver sin el permiso lo muestra y apaga la captura; recuperarlo por fuera no la reactiva", async () => {
    activated();
    await mount();
    mockNative.access = false;
    await foreground();
    expect(hasText(tree, MISSING)).toBe(true);
    expect(hasText(tree, "Activada")).toBe(false);
    expect(capturing()).toEqual([]);
    mockNative.access = true;
    await foreground();
    expect(hasText(tree, "Desactivada")).toBe(true);
    expect(capturing()).toEqual([]);
  });

  it("con la app en otra pantalla, volver sin el permiso también apaga la captura", async () => {
    activated();
    tree = await render(<BankAlertNotificationHost introVisible />);
    expect(capturing()).toEqual(["push"]);
    mockNative.access = false;
    await foreground();
    expect(capturing()).toEqual([]);
  });

  it("solo muestra los canales de esta versión de la app", async () => {
    await mount();
    expect(hasText(tree, "SMS del banco")).toBe(false);
    act(() => tree.unmount());
    mockNative.available = [];
    await mount();
    expect(tree.root.findAllByType(Switch)).toHaveLength(0);
    expect(hasText(tree, "Esta versión de la app no incluye la detección de movimientos.")).toBe(true);
  });

  it("avisa si falta el permiso de notificaciones de la app, solo con un canal en uso", async () => {
    mockPermission = "denied";
    await mount();
    expect(hasText(tree, NO_NOTICES)).toBe(false);
    await toggle(true);
    await press(tree, "Activar");
    expect(hasText(tree, NO_NOTICES)).toBe(true);
    mockPermission = "granted";
    await update();
    expect(hasText(tree, NO_NOTICES)).toBe(false);
  });
});

describe("activar", () => {
  it("muestra la divulgación y no hace nada con «Ahora no»", async () => {
    await mount();
    await toggle(true);
    expect(hasText(tree, "Detecta tus movimientos")).toBe(true);
    expect(hasText(tree, PUSH_TEXT)).toBe(true);
    expect(hasText(tree, "Android te pedirá acceso a todas las notificaciones. Easy Expenses ignora las de otras apps.")).toBe(true);
    await press(tree, "Ahora no");
    expect(hasText(tree, PUSH_TEXT)).toBe(false);
    expect(mockRecord).not.toHaveBeenCalled();
    expect(await consents()).toEqual([]);
  });

  it("registra en el servidor antes de capturar", async () => {
    mockRecord.mockImplementation(async (_name, { kind, version }) => {
      expect(capturing()).toEqual([]);
      expect(await consents()).toEqual([]);
      return { data: { kind, version } };
    });
    await mount();
    await toggle(true);
    await press(tree, "Activar");
    expect(mockRecord.mock.calls).toEqual([["recordPrivacyConsent", { kind: "bankAlertsPush", version: "v1", expectedUid: "u1" }]]);
    expect(hasText(tree, "Activada")).toBe(true);
    expect(hasText(tree, PUSH_TEXT)).toBe(false);
    expect(mockNative.openSettings).not.toHaveBeenCalled();
    expect(await readDetection()).toMatchObject({ uid: "u1", spaceId: "space-1", timezone: "America/Bogota" });
  });

  it.each([
    ["falla el servidor", () => mockRecord.mockRejectedValueOnce(new Error("offline"))],
    ["el servidor responde sin el canal", () => mockRecord.mockResolvedValueOnce({ data: { version: "v1" } })],
  ])("si %s no activa, lo explica y permite reintentar", async (_case, prepare) => {
    prepare();
    await mount();
    await toggle(true);
    await press(tree, "Activar");
    expect(hasText(tree, CONSENT_ERROR)).toBe(true);
    expect(capturing()).toEqual([]);
    expect(await consents()).toEqual([]);
    await press(tree, "Activar");
    expect(hasText(tree, CONSENT_ERROR)).toBe(false);
    expect(hasText(tree, "Activada")).toBe(true);
  });

  it("si no se puede guardar en el teléfono queda desactivada y lo explica", async () => {
    mockRecord.mockImplementation(async (_name, { kind, version }) => { mockStoreFails = true; return { data: { kind, version } }; });
    await mount();
    await toggle(true);
    await press(tree, "Activar");
    expect(hasText(tree, "No pudimos activar la detección en este teléfono. Inténtalo de nuevo.")).toBe(true);
    expect(capturing()).toEqual([]);
  });

  it.each([
    ["cambia la cuenta", () => { mockSession.uid = "u2"; }],
    ["cambia el espacio activo", () => { mockSpace = makeSpace({ id: "h1", type: "household" }); }],
    ["se cierra la pantalla", () => act(() => tree.unmount())],
  ])("si %s durante el registro no activa ni abre Ajustes", async (_case, change) => {
    let answer!: (value: unknown) => void;
    mockRecord.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    mockNative.access = false;
    await mount();
    await toggle(true);
    act(() => { void button(tree, "Activar")!.props.onPress(); });
    change();
    if (mockSpace?.type === "household") await update();
    await act(async () => answer({ data: { kind: "bankAlertsPush", version: "v1" } }));
    await flush();
    expect(capturing()).toEqual([]);
    expect(await consents()).toEqual([]);
    expect(mockNative.openSettings).not.toHaveBeenCalled();
  });

  it("sin acceso abre Ajustes con la captura apagada y termina al volver con el permiso", async () => {
    mockNative.access = false;
    await mount();
    await toggle(true);
    await press(tree, "Activar");
    expect(mockNative.openSettings).toHaveBeenCalledTimes(1);
    expect(hasText(tree, MISSING)).toBe(true);
    expect(capturing()).toEqual([]);
    const accepted = (await readDetection())!.channels.push;

    mockNative.access = true;
    await foreground();
    expect(hasText(tree, "Activada")).toBe(true);
    expect(capturing()).toEqual(["push"]);
    // The date is the one of the disclosure, not of the return.
    expect((await readDetection())!.channels.push).toEqual(accepted);
    expect(mockRecord).toHaveBeenCalledTimes(1);
  });

  it("si vuelve sin conceder el permiso, puede abrir Ajustes otra vez o desactivar", async () => {
    store();
    mockNative.access = false;
    await mount();
    await press(tree, "Abrir Ajustes");
    await foreground();
    expect(hasText(tree, MISSING)).toBe(true);
    expect(mockNative.openSettings).toHaveBeenCalledTimes(1);
    await press(tree, "Desactivar");
    expect(hasText(tree, "Desactivada")).toBe(true);
    expect(await consents()).toEqual([]);
    mockNative.access = true;
    await foreground();
    expect(capturing()).toEqual([]);
  });

  it("explica si no se pudo abrir Ajustes", async () => {
    store();
    mockNative.access = false;
    mockNative.openSettings.mockRejectedValue(new Error("no activity"));
    await mount();
    await press(tree, "Abrir Ajustes");
    expect(hasText(tree, "No pudimos abrir Ajustes. Busca Easy Expenses en el acceso a notificaciones de Android.")).toBe(true);
  });

  it.each([["un Hogar", { type: "household" }], ["un Personal en otra moneda", { baseCurrency: "USD" }]] as const)(
    "en %s explica el límite, no activa y sí deja desactivar", async (_case, overrides) => {
      mockSpace = makeSpace(overrides);
      await mount();
      expect(hasText(tree, "La detección solo funciona en el espacio Personal en pesos colombianos (COP). No puedes activarla desde el espacio actual.")).toBe(true);
      expect(tree.root.findByType(Switch).props.disabled).toBe(true);
      act(() => tree.unmount());
      activated();
      await mount();
      expect(tree.root.findByType(Switch).props.disabled).toBe(false);
      await toggle(false);
      expect(await consents()).toEqual([]);
    });

  it("en un Hogar tampoco deja reactivar un canal sin permiso", async () => {
    mockSpace = makeSpace({ type: "household" });
    store();
    mockNative.access = false;
    await mount();
    expect(button(tree, "Abrir Ajustes")!.props.disabled).toBe(true);
    expect(button(tree, "Desactivar")!.props.disabled).toBe(false);
  });

  it("el canal SMS usa su propia divulgación y su propio comprobante", async () => {
    mockNative.available = ["push", "sms"];
    await mount();
    await toggle(true, 1);
    expect(hasText(tree, SMS_TEXT)).toBe(true);
    expect(hasText(tree, PUSH_TEXT)).toBe(false);
    await press(tree, "Activar");
    expect(mockRecord.mock.calls[0][1]).toEqual({ kind: "bankAlertsSms", version: "v1", expectedUid: "u1" });
  });
});

describe("desactivar", () => {
  it("sin pendientes es inmediato y retira el aviso", async () => {
    activated();
    await mount();
    await toggle(false);
    expect(tree.root.findAllByType(ConfirmDialog)).toHaveLength(0);
    expect(hasText(tree, "Desactivada")).toBe(true);
    expect(capturing()).toEqual([]);
    expect(await consents()).toEqual([]);
    expect(mockDismiss).toHaveBeenCalledWith("bank-alerts");
  });

  it("con pendientes pide confirmación y después los borra", async () => {
    activated();
    await saveDraft();
    await mount();
    await toggle(false);
    await act(async () => tree.root.findByType(ConfirmDialog).props.onCancel());
    expect(capturing()).toEqual(["push"]);
    expect(await listDetectedDrafts("u1", "space-1")).toHaveLength(1);

    await toggle(false);
    await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
    await flush();
    expect(tree.root.findAllByType(ConfirmDialog)).toHaveLength(0);
    expect(capturing()).toEqual([]);
    expect(await listDetectedDrafts("u1", "space-1")).toEqual([]);
    expect(mockDismiss).toHaveBeenCalledWith("bank-alerts");
  });

  it("si queda otro canal conserva los pendientes y no pregunta", async () => {
    mockNative.available = ["push", "sms"];
    jest.spyOn(CHANNEL_ACCESS.sms, "has").mockResolvedValue(true);
    activated(["push", "sms"]);
    await saveDraft();
    await mount();
    await toggle(false);
    expect(tree.root.findAllByType(ConfirmDialog)).toHaveLength(0);
    expect(capturing()).toEqual(["sms"]);
    expect(await listDetectedDrafts("u1", "space-1")).toHaveLength(1);
    expect(mockDismiss).not.toHaveBeenCalled();
  });

  it("si la captura no se pudo detener lo dice y conserva los pendientes", async () => {
    activated();
    await saveDraft();
    await mount();
    mockNative.stuck = true;
    await toggle(false);
    await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
    await flush();
    expect(hasText(tree, "No pudimos desactivar la detección. Inténtalo de nuevo.")).toBe(true);
    expect(await listDetectedDrafts("u1", "space-1")).toHaveLength(1);
  });
});
