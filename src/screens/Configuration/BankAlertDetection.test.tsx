import React from "react";
import { AppState, Linking, Platform, Switch, type AppStateStatus } from "react-native";
import { act } from "react-test-renderer";
import { BottomSheet } from "@/src/components/BottomSheet";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { BankAlertNotificationHost } from "@/src/features/bank-alerts/BankAlertNotificationHost";
import { CHANNEL_ACCESS } from "@/src/features/bank-alerts/detection/access";
import { holdForAccess, readDetection } from "@/src/features/bank-alerts/detection/settings";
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

const mockWrites: string[] = [];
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
    mockWrites.push(`${channel}:${enabled}`);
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
let mockUser: { uid: string } | null = { uid: "u1" };
jest.mock("@/src/database", () => ({ auth: { get currentUser() { return mockSession; } } }));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: mockUser, workspaceStatus: "ready" }),
}));
let mockSpace: Space | undefined;
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: mockSpace ? { space: mockSpace, role: "owner" } : null }),
}));
let mockPermission: string | undefined;
let mockCanAskAgain = true;
const mockRequestPermission = jest.fn();
jest.mock("@/src/features/notifications/hooks/useNotificationPermission", () => ({
  useNotificationPermission: () => ({
    data: mockPermission ? { status: mockPermission, canAskAgain: mockCanAskAgain } : undefined,
    requestPermission: { mutateAsync: () => mockRequestPermission() },
  }),
}));
jest.mock("@/src/utils", () => ({ Navigation: () => ({ goBack: jest.fn() }) }));
jest.mock("@/src/features/bank-alerts/BankAlertReview", () => ({ BankAlertReview: () => null }));

const PUSH_TEXT = "Easy Expenses leerá las notificaciones de Nu y Nequi para detectar compras y transferencias, incluso con la app cerrada. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Los datos detectados, como el monto, la fecha, el comercio y los últimos dígitos de la cuenta, se guardan cifrados en tu teléfono para que los revises. Caducan a las 72 horas y se borran la próxima vez que abras la app. Solo se registra lo que tú confirmes.";
const SMS_TEXT = "Easy Expenses recibirá los SMS nuevos para detectar alertas de tu banco, incluso con la app cerrada. Android le entregará todos los SMS nuevos, también los personales; Easy Expenses descarta los que no son movimientos bancarios. No lee tus mensajes anteriores. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Los datos detectados, como el monto, la fecha, el comercio y los últimos dígitos de la cuenta, se guardan cifrados en tu teléfono para que los revises. Caducan a las 72 horas y se borran la próxima vez que abras la app. Solo se registra lo que tú confirmes.";
const CONSENT_ERROR = "No pudimos registrar tu autorización. Revisa tu conexión e inténtalo de nuevo.";
const NO_NOTICES = "Las alertas aparecerán en Por revisar, pero no recibirás avisos.";
const MISSING = "Falta el permiso de Android";
const KEY = "bankAlertDetection.v1";

let tree: Tree;
let platform: jest.ReplaceProperty<typeof Platform.OS>;
const appStateListeners = new Set<(state: AppStateStatus) => void>();

const store = (channels: string[] = ["push"], uid = "u1") => mockStore.set(KEY, JSON.stringify({
  uid, spaceId: "space-1", timezone: "America/Bogota",
  channels: Object.fromEntries(channels.map((channel) => [channel, { version: channel === "push" ? "v2" : "v1", acceptedAt: 1_000 }])),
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
const startActivation = async () => {
  let answer!: (value: unknown) => void;
  mockRecord.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
  await toggle(true);
  act(() => { void button(tree, "Activar")!.props.onPress(); });
  return async () => {
    await act(async () => answer({ data: { kind: "bankAlertsPush", version: "v2" } }));
    await flush();
  };
};
const mountHost = async () => { tree = await render(<BankAlertNotificationHost introVisible />); };
const capturing = () => [...mockNative.enabled];

beforeEach(async () => {
  mockStoreFails = false;
  mockStore.clear();
  await clearDetectedDrafts({ exceptUid: undefined });
  Object.assign(mockNative, { available: ["push"], access: true, stuck: false });
  mockNative.enabled.clear();
  mockWrites.length = 0;
  mockNative.openSettings.mockReset().mockResolvedValue(undefined);
  mockDismiss.mockClear();
  mockRecord.mockReset().mockImplementation(async (_name, { kind, version }) => ({ data: { kind, version } }));
  mockSession.uid = "u1";
  mockUser = { uid: "u1" };
  mockCanAskAgain = true;
  mockRequestPermission.mockReset();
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

  it("sin acceso repite el apagado aunque el canal ya parezca apagado: el disco pudo no guardarlo", async () => {
    mockNative.access = false;
    await mountHost();
    expect(mockWrites).toContain("push:false");
  });

  it.each(["u1", undefined])("volver a la app borra del disco los borradores caducados, sin abrir la bandeja (sesión %s)", async (uid) => {
    await saveDraft();
    mockUser = uid ? { uid } : null;
    await mountHost();
    expect(mockStore.get("bankAlertDrafts.v1")).toContain("2026-12-21");
    jest.spyOn(Date, "now").mockReturnValue(Date.now() + 72 * 60 * 60 * 1000 + 1);
    await foreground();
    expect(mockStore.has("bankAlertDrafts.v1")).toBe(false);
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

describe("«Permitir avisos»", () => {
  let openSettings: jest.SpyInstance;
  beforeEach(() => {
    mockPermission = "denied";
    activated();
    openSettings = jest.spyOn(Linking, "openSettings").mockReset().mockResolvedValue(undefined);
  });
  // Time that the permission request takes: Android answers at once without a dialog.
  const answerAfter = (ms: number, status: string) => {
    const start = Date.now();
    const now = jest.spyOn(Date, "now").mockReturnValue(start);
    mockRequestPermission.mockImplementation(async () => { now.mockReturnValue(start + ms); return { status, canAskAgain: false }; });
  };

  it.each([["granted", 3_000], ["denied", 3_000], ["granted", 5]])("pide el permiso y respeta la respuesta %s (%d ms)", async (status, ms) => {
    await mount();
    answerAfter(ms, status);
    await press(tree, "Permitir avisos");
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(openSettings).not.toHaveBeenCalled();
  });

  it("abre Ajustes si Android rechaza sin mostrar el diálogo", async () => {
    await mount();
    answerAfter(5, "denied");
    await press(tree, "Permitir avisos");
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it("abre Ajustes directamente si ya se sabe que no hay diálogo, y explica si no puede", async () => {
    mockCanAskAgain = false;
    openSettings.mockRejectedValue(new Error("no activity"));
    await mount();
    await press(tree, "Permitir avisos");
    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(hasText(tree, "No pudimos abrir Ajustes. Abre los ajustes de tu dispositivo y busca Easy Expenses.")).toBe(true);
  });
});

it.each([
  [["push"], "Cuando la activas, Easy Expenses detecta movimientos de Nu y Nequi y los deja en Por revisar. Tú decides cuáles registrar."],
  [["push", "sms"], "Cuando la activas, Easy Expenses detecta movimientos en las notificaciones de Nu y Nequi y en los SMS de tu banco, y los deja en Por revisar. Tú decides cuáles registrar."],
])("la introducción describe los canales de la versión (%s)", async (available, intro) => {
  mockNative.available = available;
  await mount();
  expect(hasText(tree, intro)).toBe(true);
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
    expect(mockRecord.mock.calls).toEqual([["recordPrivacyConsent", { kind: "bankAlertsPush", version: "v2", expectedUid: "u1" }]]);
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
    await act(async () => answer({ data: { kind: "bankAlertsPush", version: "v2" } }));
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
    const { since, ...accepted } = (await readDetection())!.awaitingAccess!.push!;
    expect(since).toBe(accepted.acceptedAt);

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

  describe("si sale antes de conceder el acceso", () => {
    const acceptAndLeave = async () => {
      mockNative.access = false;
      await mount();
      await toggle(true);
      await press(tree, "Activar");
      act(() => tree.unmount());
      mockNative.access = true;
      return (await readDetection())!.awaitingAccess!.push!;
    };

    it("se completa al abrir la app, sin pasar por la pantalla y con la misma fecha", async () => {
      const { acceptedAt } = await acceptAndLeave();
      await mountHost();
      expect(capturing()).toEqual(["push"]);
      expect((await readDetection())!.channels.push).toEqual({ version: "v2", acceptedAt });
    });

    it("se completa al volver a primer plano", async () => {
      await acceptAndLeave();
      mockNative.access = false;
      await mountHost();
      expect(capturing()).toEqual([]);
      mockNative.access = true;
      await foreground();
      expect(capturing()).toEqual(["push"]);
    });

    it("no se completa para otra cuenta", async () => {
      await acceptAndLeave();
      mockUser = { uid: "u2" };
      await mountHost();
      expect(capturing()).toEqual([]);
    });

    it("no se completa pasadas 24 horas", async () => {
      const { acceptedAt } = await acceptAndLeave();
      jest.spyOn(Date, "now").mockReturnValue(acceptedAt + 24 * 60 * 60 * 1000 + 1);
      await mountHost();
      expect(capturing()).toEqual([]);
    });

    it("no se completa si la desactivó antes", async () => {
      await acceptAndLeave();
      mockNative.access = false;
      await mount();
      await press(tree, "Desactivar");
      act(() => tree.unmount());
      mockNative.access = true;
      await mountHost();
      expect(capturing()).toEqual([]);
    });

    it("«Abrir Ajustes» también deja la activación pendiente", async () => {
      store();
      mockNative.access = false;
      await mount();
      await press(tree, "Abrir Ajustes");
      act(() => tree.unmount());
      mockNative.access = true;
      await mountHost();
      expect(capturing()).toEqual(["push"]);
      expect((await readDetection())!.channels.push!.acceptedAt).toBe(1_000);
    });
  });

  it("«Ahora no» borra la activación pendiente de ese canal", async () => {
    await mount();
    await toggle(true);
    await holdForAccess({ uid: "u1", spaceId: "space-1", timezone: "America/Bogota" }, "push");
    await press(tree, "Ahora no");
    expect((await readDetection())?.awaitingAccess).toBeUndefined();
    await foreground();
    expect(capturing()).toEqual([]);
  });

  it("al volver de Ajustes con el permiso desaparece el error anterior", async () => {
    store();
    mockNative.access = false;
    mockNative.openSettings.mockRejectedValue(new Error("no activity"));
    await mount();
    await press(tree, "Abrir Ajustes");
    const message = "No pudimos abrir Ajustes. Busca Easy Expenses en el acceso a notificaciones de Android.";
    expect(hasText(tree, message)).toBe(true);
    mockNative.access = true;
    await foreground();
    expect(hasText(tree, "Activada")).toBe(true);
    expect(hasText(tree, message)).toBe(false);
  });

  it("dos toques seguidos en «Activar» registran una sola vez", async () => {
    await mount();
    await toggle(true);
    const { onPress } = button(tree, "Activar")!.props;
    await act(async () => { onPress(); onPress(); });
    await flush();
    expect(mockRecord).toHaveBeenCalledTimes(1);
    expect(hasText(tree, "Activada")).toBe(true);
  });

  it("si cambia la cuenta con la pantalla abierta, no hereda la divulgación, la respuesta ni el estado", async () => {
    await mount();
    const answer = await startActivation();
    mockUser = { uid: "u2" };
    mockSession.uid = "u2";
    await update();
    expect(tree.root.findAllByType(BottomSheet)).toHaveLength(0);
    await answer();
    expect(capturing()).toEqual([]);
    expect(await readDetection()).toBeNull();
    expect(hasText(tree, "Desactivada")).toBe(true);

    mockUser = { uid: "u1" };
    mockSession.uid = "u1";
    activated();
    await update();
    expect(hasText(tree, "Activada")).toBe(true);
  });

  it.each([
    ["«Ahora no»", () => press(tree, "Ahora no")],
    ["cerrar o atrás", async () => { act(() => tree.root.findByType(BottomSheet).props.onClose()); await flush(); }],
  ])("%s mientras responde el servidor cancela la activación", async (_case, cancel) => {
    await mount();
    const answer = await startActivation();
    await cancel();
    expect(tree.root.findAllByType(BottomSheet)).toHaveLength(0);
    expect(tree.root.findByType(Switch).props.disabled).toBe(false);
    await answer();
    expect(capturing()).toEqual([]);
    expect(await readDetection()).toBeNull();
    expect(hasText(tree, "Desactivada")).toBe(true);

    await toggle(true);
    await press(tree, "Activar");
    expect(hasText(tree, "Activada")).toBe(true);
  });

  it("el error de un intento no sigue visible al cerrar ni al volver a abrir la divulgación", async () => {
    mockRecord.mockRejectedValueOnce(new Error("offline"));
    await mount();
    await toggle(true);
    await press(tree, "Activar");
    expect(hasText(tree, CONSENT_ERROR)).toBe(true);
    await press(tree, "Ahora no");
    expect(hasText(tree, CONSENT_ERROR)).toBe(false);
    await toggle(true);
    expect(hasText(tree, CONSENT_ERROR)).toBe(false);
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
      expect(hasText(tree, "Sigue activa y guarda las alertas en tu espacio Personal.")).toBe(true);
      expect(hasText(tree, "La detección solo funciona en el espacio Personal en pesos colombianos (COP). No puedes activarla desde el espacio actual.")).toBe(false);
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

  it.each([["sin", 0], ["con", 1]])("salir justo después de apagar la apaga igual, %s pendientes y sin borrarlos", async (_case, count) => {
    activated();
    if (count) await saveDraft();
    await mount();
    act(() => { tree.root.findByType(Switch).props.onValueChange(false); });
    act(() => tree.unmount());
    await flush();
    expect(capturing()).toEqual([]);
    expect(await consents()).toEqual([]);
    expect(await listDetectedDrafts("u1", "space-1")).toHaveLength(count);
  });

  it("salir mientras se prepara la confirmación también la apaga y conserva los pendientes", async () => {
    activated();
    await saveDraft();
    await mount();
    // The access is checked again only in the refresh that ends the action.
    let resume!: (granted: boolean) => void;
    const has = jest.spyOn(CHANNEL_ACCESS.push, "has").mockReturnValueOnce(new Promise((resolve) => { resume = resolve; }));
    act(() => { tree.root.findByType(Switch).props.onValueChange(false); });
    await flush();
    expect(has).toHaveBeenCalled();
    expect(capturing()).toEqual(["push"]);
    act(() => tree.unmount());
    await act(async () => resume(true));
    await flush();
    expect(capturing()).toEqual([]);
    expect(await consents()).toEqual([]);
    expect(await listDetectedDrafts("u1", "space-1")).toHaveLength(1);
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
