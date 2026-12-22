import React from "react";
import { Platform } from "react-native";
import { act } from "react-test-renderer";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import type { UserSpace } from "@/src/features/spaces";
import { clearDetectedDrafts, listDetectedDrafts, saveDetectedDraft } from "./drafts/draftStore";
import { BankAlertNotificationHost } from "./BankAlertNotificationHost";
import { settleDetectedDraft } from "./drafts/draftEvents";
import { notifyPendingDrafts, openDraftFromNotification, syncPendingNotice } from "./notification";
import { flush, hasText, makeSpace, press, render, withSafeArea, type Tree } from "./test/bankAlertTestHelpers";

const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
let mockResponseListener: ((response: Notifications.NotificationResponse) => void) | undefined;
jest.mock("expo-notifications", () => ({
  DEFAULT_ACTION_IDENTIFIER: "expo.modules.notifications.actions.DEFAULT",
  getPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPresentedNotificationsAsync: jest.fn(),
  dismissNotificationAsync: jest.fn(),
  AndroidImportance: { HIGH: 6 },
  AndroidNotificationVisibility: { PRIVATE: 2 },
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  addNotificationReceivedListener: () => ({ remove: () => undefined }),
  addNotificationResponseReceivedListener: jest.fn((listener) => {
    mockResponseListener = listener;
    return { remove: () => { mockResponseListener = undefined; } };
  }),
}));
let mockAuth: { user: { uid: string } | null; workspaceStatus: string } = { user: { uid: "u1" }, workspaceStatus: "ready" };
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => mockAuth }));
let mockSpaces: { activeSpace: UserSpace | null; isLoading: boolean; error: unknown } = { activeSpace: null, isLoading: false, error: null };
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => mockSpaces }));
type ReviewProps = { draft: unknown; attemptId?: string; onClose: () => void; onSaved: (id: string) => void };
const mockReview = jest.fn<null, [ReviewProps]>(() => null);
jest.mock("./BankAlertReview", () => ({ BankAlertReview: (props: ReviewProps) => mockReview(props) }));

const UNAVAILABLE = "Esta alerta ya no está disponible";
const STILL_STORED = "No pudimos abrir la alerta. Sigue guardada en Por revisar.";
const IN_PERSONAL = "Esta alerta está en tu espacio Personal";
const draft = { civilDate: "2026-12-03", civilTime: "10:15", amountMinor: 4_000, merchant: "TIENDA QA" };
const personal = (): UserSpace => ({ space: makeSpace(), role: "owner" });
let tapCount = 0;
const responseFor = (data: Record<string, unknown>, identifier = "bank-alert-x"): Notifications.NotificationResponse => ({
  actionIdentifier: "expo.modules.notifications.actions.DEFAULT",
  notification: {
    date: ++tapCount,
    request: { identifier, content: { title: "t", body: "b", data }, trigger: null },
  },
} as unknown as Notifications.NotificationResponse);
const tap = async (response: Notifications.NotificationResponse) => {
  await act(async () => mockResponseListener!(response));
  await flush();
};
const save = async (uid = "u1", spaceId = "space-1") =>
  (await saveDetectedDraft({ uid, spaceId, draft }))!;

const saveOther = async (amountMinor: number) =>
  (await saveDetectedDraft({ uid: "u1", spaceId: "space-1", draft: { ...draft, amountMinor } }))!;
const presented = (...identifiers: string[]) => jest.mocked(Notifications.getPresentedNotificationsAsync).mockReset()
  .mockResolvedValue(identifiers.map((identifier) => responseFor({}, identifier).notification));
const published = () => jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map(([request]) => request);

let platform: jest.ReplaceProperty<typeof Platform.OS>;
beforeEach(() => {
  mockStore.clear();
  mockReview.mockClear();
  jest.mocked(Notifications.scheduleNotificationAsync).mockReset().mockResolvedValue("id");
  jest.mocked(Notifications.setNotificationChannelAsync).mockReset().mockResolvedValue(null);
  jest.mocked(Notifications.dismissNotificationAsync).mockReset().mockResolvedValue(undefined);
  presented();
  jest.mocked(Notifications.getPermissionsAsync).mockReset()
    .mockResolvedValue({ granted: true } as Notifications.NotificationPermissionsStatus);
  jest.mocked(Notifications.getLastNotificationResponse).mockReset().mockReturnValue(null);
  jest.mocked(Notifications.clearLastNotificationResponse).mockClear();
  mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
  mockSpaces = { activeSpace: personal(), isLoading: false, error: null };
  platform = jest.replaceProperty(Platform, "OS", "android");
});
afterEach(() => platform.restore());

const SINGLE = { title: "Movimiento bancario detectado", body: "Toca para revisar y completar el registro" };
const SEVERAL = { title: "Movimientos bancarios detectados", body: "Toca para revisarlos en Por revisar" };

describe("notifyPendingDrafts", () => {
  it("con un pendiente usa el copy individual y lleva solo bankAlertDraftId", async () => {
    const detected = await save();
    await notifyPendingDrafts("u1", "space-1", detected);
    expect(published()).toEqual([{
      identifier: "bank-alerts",
      content: { ...SINGLE, data: { bankAlertDraftId: detected.id } },
      trigger: { channelId: "bank-alerts" },
    }]);
  });

  it("con dos o más reemplaza el mismo aviso por el múltiple, sin datos de los movimientos", async () => {
    await notifyPendingDrafts("u1", "space-1", await save());
    await notifyPendingDrafts("u1", "space-1", await saveOther(9_000));
    expect(published().map(({ identifier }) => identifier)).toEqual(["bank-alerts", "bank-alerts"]);
    expect(published()[1].content).toEqual({ ...SEVERAL, data: { bankAlertTray: true } });
  });

  it("crea antes su propio canal, privado en la pantalla de bloqueo", async () => {
    await notifyPendingDrafts("u1", "space-1", await save());
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith("bank-alerts", expect.objectContaining({
      name: "Alertas bancarias",
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      enableVibrate: true,
    }));
    expect(jest.mocked(Notifications.setNotificationChannelAsync).mock.invocationCallOrder[0])
      .toBeLessThan(jest.mocked(Notifications.scheduleNotificationAsync).mock.invocationCallOrder[0]);
  });

  it("sin permiso no publica el aviso y el borrador sigue en la bandeja", async () => {
    jest.mocked(Notifications.getPermissionsAsync)
      .mockResolvedValue({ granted: false } as Notifications.NotificationPermissionsStatus);
    await notifyPendingDrafts("u1", "space-1", await save());
    expect(published()).toEqual([]);
    expect(await listDetectedDrafts("u1", "space-1")).toHaveLength(1);
  });

  it("no avisa si el borrador se resolvió o se borró al cerrar sesión antes de publicarlo", async () => {
    const settled = await save();
    await saveOther(9_000);
    await settleDetectedDraft(settled);
    await notifyPendingDrafts("u1", "space-1", settled);
    const cleared = await saveOther(7_000);
    await clearDetectedDrafts({ exceptUid: undefined });
    await notifyPendingDrafts("u1", "space-1", cleared);
    expect(published()).toEqual([]);
  });
});

describe("si no se puede leer el almacén", () => {
  const failingRead = () => jest.spyOn(SecureStore, "getItemAsync").mockRejectedValue(new Error("keystore"));

  it("syncPendingNotice deja el aviso como estaba", async () => {
    await save();
    presented("bank-alerts");
    const read = failingRead();
    await syncPendingNotice("u1", "space-1");
    read.mockRestore();
    expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalled();
    expect(published()).toEqual([]);
  });

  it("notifyPendingDrafts entrega el error a quien llama y no bloquea el siguiente aviso", async () => {
    const detected = await save();
    const read = failingRead();
    await expect(notifyPendingDrafts("u1", "space-1", detected)).rejects.toThrow("keystore");
    read.mockRestore();
    expect(published()).toEqual([]);
    await notifyPendingDrafts("u1", "space-1", detected);
    expect(published()).toHaveLength(1);
  });
});

describe("syncPendingNotice", () => {
  it("sin pendientes retira solo el aviso propio", async () => {
    presented("bank-alerts", "bill-1", "bank-alert-viejo");
    await syncPendingNotice("u1", "space-1");
    expect(jest.mocked(Notifications.dismissNotificationAsync).mock.calls).toEqual([["bank-alerts"]]);
    expect(published()).toEqual([]);
  });

  it("si queda uno y el aviso seguía visible, lo actualiza sin sonido", async () => {
    const detected = await save();
    presented("bill-1", "bank-alerts");
    await syncPendingNotice("u1", "space-1");
    expect(published()).toEqual([{
      identifier: "bank-alerts",
      content: { ...SINGLE, data: { bankAlertDraftId: detected.id }, sound: false },
      trigger: { channelId: "bank-alerts" },
    }]);
    expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalled();
  });

  it("si la persona ya había quitado el aviso, no reaparece", async () => {
    await save();
    presented("bill-1", "bank-alert-viejo");
    await syncPendingNotice("u1", "space-1");
    expect(published()).toEqual([]);
    expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalled();
  });

  it("sin sesión retira el aviso aunque queden borradores guardados", async () => {
    await save();
    presented("bank-alerts");
    await syncPendingNotice(undefined, undefined);
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith("bank-alerts");
    expect(published()).toEqual([]);
  });

  it("guardar o descartar sincroniza el aviso con lo que queda", async () => {
    const first = await save();
    const second = await saveOther(9_000);
    presented("bank-alerts");
    await settleDetectedDraft(first);
    await flush();
    expect(published().map(({ content }) => content.data)).toEqual([{ bankAlertDraftId: second.id }]);
    await settleDetectedDraft(second);
    await flush();
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith("bank-alerts");
  });

  it("una alerta que llega durante la actualización deja publicado el estado final", async () => {
    await save();
    let release!: () => void;
    jest.mocked(Notifications.getPresentedNotificationsAsync).mockReset().mockImplementation(async () => {
      await new Promise<void>((resolve) => { release = resolve; });
      return [responseFor({}, "bank-alerts").notification];
    });
    const syncing = syncPendingNotice("u1", "space-1");
    await flush();
    const notifying = notifyPendingDrafts("u1", "space-1", await saveOther(9_000));
    await flush();
    expect(published()).toEqual([]);
    release();
    await Promise.all([syncing, notifying]);
    expect(published().map(({ content }) => [content.data, content.sound])).toEqual([
      [{ bankAlertDraftId: expect.any(String) }, false],
      [{ bankAlertTray: true }, undefined],
    ]);
  });
});

describe("openDraftFromNotification", () => {
  it("valida uid y espacio antes de devolver el borrador", async () => {
    const detected = await save();
    const response = responseFor({ bankAlertDraftId: detected.id });
    expect(await openDraftFromNotification(response, "u1", "space-1")).toEqual(detected);
    expect(await openDraftFromNotification(response, "u2", "space-1")).toBeNull();
    expect(await openDraftFromNotification(response, "u1", "home-1")).toBeNull();
    expect(await openDraftFromNotification(response, undefined, undefined)).toBeNull();
    expect(await openDraftFromNotification(responseFor({ personalBillSpace: "space-1" }), "u1", "space-1")).toBeNull();
  });
});

describe("BankAlertNotificationHost", () => {
  let tree: Tree;
  afterEach(() => act(() => tree.unmount()));

  it("un aviso de otro uid o espacio no abre nada y muestra «Esta alerta ya no está disponible»", async () => {
    const foreign = await save("u2");
    const otherSpace = await saveDetectedDraft({ uid: "u1", spaceId: "space-9", draft: { ...draft, amountMinor: 7_000 } });
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: foreign.id }));
    expect(hasText(tree, UNAVAILABLE)).toBe(true);
    await press(tree, "Entendido");
    expect(hasText(tree, UNAVAILABLE)).toBe(false);
    await tap(responseFor({ bankAlertDraftId: otherSpace!.id }));
    expect(hasText(tree, UNAVAILABLE)).toBe(true);
    expect(mockReview).not.toHaveBeenCalled();
  });

  it.each(["individual", "múltiple"])("en un Hogar el toque del aviso %s dice dónde está la alerta, sin abrirla", async (kind) => {
    const detected = await save();
    mockSpaces = { activeSpace: { space: makeSpace({ id: "home-1", type: "household" }), role: "owner" }, isLoading: false, error: null };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor(kind === "individual" ? { bankAlertDraftId: detected.id } : { bankAlertTray: true }));
    expect(hasText(tree, IN_PERSONAL)).toBe(true);
    expect(mockReview).not.toHaveBeenCalled();
  });

  it("un aviso de un borrador consumido no reabre el formulario", async () => {
    const detected = await save();
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    const first = responseFor({ bankAlertDraftId: detected.id });
    await tap(first);
    expect(mockReview).toHaveBeenCalledTimes(1);
    await act(async () => mockReview.mock.lastCall![0].onSaved("tx-1"));
    await flush();
    mockReview.mockClear();
    // The same response delivered again is ignored, and a new tap finds the draft consumed.
    await tap(first);
    expect(hasText(tree, UNAVAILABLE)).toBe(false);
    await tap(responseFor({ bankAlertDraftId: detected.id }));
    expect(hasText(tree, UNAVAILABLE)).toBe(true);
    expect(mockReview).not.toHaveBeenCalled();
  });

  it("en frío espera la sesión y el Personal antes de abrir la revisión", async () => {
    const detected = await save();
    jest.mocked(Notifications.getLastNotificationResponse).mockReturnValue(responseFor({ bankAlertDraftId: detected.id }));
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "loading" };
    mockSpaces = { activeSpace: null, isLoading: true, error: null };
    tree = await render(<BankAlertNotificationHost introVisible />);
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
    expect(mockReview).not.toHaveBeenCalled();
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
    await act(async () => tree.update(withSafeArea(<BankAlertNotificationHost introVisible={false} />)));
    await flush();
    expect(mockReview).not.toHaveBeenCalled();
    expect(hasText(tree, UNAVAILABLE)).toBe(false);
    mockSpaces = { activeSpace: personal(), isLoading: false, error: null };
    await act(async () => tree.update(withSafeArea(<BankAlertNotificationHost introVisible={false} />)));
    await flush();
    expect(mockReview).toHaveBeenLastCalledWith(expect.objectContaining({ draft: detected.draft }));
  });

  it("conserva el toque pendiente si el host se vuelve a montar", async () => {
    const detected = await save();
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "loading" };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: detected.id }));
    act(() => tree.unmount());
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    expect(mockReview).toHaveBeenLastCalledWith(expect.objectContaining({ draft: detected.draft, attemptId: detected.id }));
  });

  const refresh = async () => {
    await act(async () => tree.update(withSafeArea(<BankAlertNotificationHost introVisible={false} />)));
    await flush();
  };
  const hasMessage = () => [UNAVAILABLE, STILL_STORED, IN_PERSONAL].some((text) => hasText(tree, text));

  it("si falla la preparación del espacio conserva el toque en silencio y abre la revisión al reintentar", async () => {
    const older = await saveOther(9_000);
    const detected = await save();
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "error" };
    mockSpaces = { activeSpace: null, isLoading: true, error: null };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: older.id }));
    // A newer tap replaces the queued one.
    await tap(responseFor({ bankAlertDraftId: detected.id }));
    expect(hasMessage()).toBe(false);
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "loading" };
    await refresh();
    expect(hasMessage()).toBe(false);
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
    mockSpaces = { activeSpace: personal(), isLoading: false, error: null };
    await refresh();
    expect(mockReview.mock.lastCall?.[0].attemptId).toBe(detected.id);
    expect(mockReview.mock.calls.some(([{ attemptId }]) => attemptId === older.id)).toBe(false);
    expect(hasMessage()).toBe(false);
  });

  it.each([
    ["al cerrar sesión", null],
    ["al cambiar de usuario", { uid: "u2" }],
  ])("%s descarta sin avisar el toque en espera", async (_when, next) => {
    const detected = await save();
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "error" };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: detected.id }));
    mockAuth = { user: next, workspaceStatus: next ? "ready" : "loading" };
    await refresh();
    expect(hasMessage()).toBe(false);
    mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
    await refresh();
    expect(hasMessage()).toBe(false);
    expect(mockReview).not.toHaveBeenCalled();
  });

  it.each([
    ["sin sesión", null, "loading"],
    ["con una cuenta de la versión anterior", { uid: "u1" }, "legacy"],
  ])("%s el toque dice que la alerta ya no está disponible", async (_when, user, workspaceStatus) => {
    const detected = await save();
    mockAuth = { user, workspaceStatus };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: detected.id }));
    expect(hasText(tree, UNAVAILABLE)).toBe(true);
  });

  it.each(["individual", "múltiple"])("si no cargan los espacios, el toque del aviso %s dice que sigue guardada y no la abre después", async (kind) => {
    const detected = await save();
    mockSpaces = { activeSpace: null, isLoading: true, error: new Error("offline") };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor(kind === "individual" ? { bankAlertDraftId: detected.id } : { bankAlertTray: true }));
    expect(hasText(tree, STILL_STORED)).toBe(true);
    expect(hasText(tree, UNAVAILABLE)).toBe(false);
    await press(tree, "Entendido");
    mockSpaces = { activeSpace: personal(), isLoading: false, error: null };
    await refresh();
    expect(hasMessage()).toBe(false);
    expect(mockReview).not.toHaveBeenCalled();
  });

  it.each(["inexistente", "resuelto", "vencido", "de otra cuenta"])("si no cargan los espacios y el borrador es %s, ya no está disponible", async (kind) => {
    const detected = await save(kind === "de otra cuenta" ? "u2" : "u1");
    if (kind === "resuelto") await settleDetectedDraft(detected);
    if (kind === "vencido") {
      mockStore.set("bankAlertDrafts.v1", JSON.stringify([{ ...detected, expiresAt: Date.now() - 1 }]));
    }
    mockSpaces = { activeSpace: null, isLoading: true, error: new Error("offline") };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: kind === "inexistente" ? "otroBorrador" : detected.id }));
    expect(hasText(tree, UNAVAILABLE)).toBe(true);
    expect(hasText(tree, STILL_STORED)).toBe(false);
  });

  it("ignora la respuesta de un recordatorio de obligación", async () => {
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ personalBillSpace: "space-1" }, "bill-1"));
    expect(Notifications.clearLastNotificationResponse).not.toHaveBeenCalled();
    expect(hasText(tree, UNAVAILABLE)).toBe(false);
    expect(mockReview).not.toHaveBeenCalled();
  });
});
