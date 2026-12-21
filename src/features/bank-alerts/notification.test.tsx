import React from "react";
import { Platform } from "react-native";
import { act } from "react-test-renderer";
import * as Notifications from "expo-notifications";
import type { UserSpace } from "@/src/features/spaces";
import { saveDetectedDraft } from "./drafts/draftStore";
import { BankAlertNotificationHost } from "./BankAlertNotificationHost";
import { notifyDetectedDraft, openDraftFromNotification } from "./notification";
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

let platform: jest.ReplaceProperty<typeof Platform.OS>;
beforeEach(() => {
  mockStore.clear();
  mockReview.mockClear();
  jest.mocked(Notifications.scheduleNotificationAsync).mockReset().mockResolvedValue("id");
  jest.mocked(Notifications.getPermissionsAsync).mockReset()
    .mockResolvedValue({ granted: true } as Notifications.NotificationPermissionsStatus);
  jest.mocked(Notifications.getLastNotificationResponse).mockReset().mockReturnValue(null);
  jest.mocked(Notifications.clearLastNotificationResponse).mockClear();
  mockAuth = { user: { uid: "u1" }, workspaceStatus: "ready" };
  mockSpaces = { activeSpace: personal(), isLoading: false, error: null };
  platform = jest.replaceProperty(Platform, "OS", "android");
});
afterEach(() => platform.restore());

describe("notifyDetectedDraft", () => {
  it("el aviso lleva solo bankAlertDraftId y el copy exacto", async () => {
    const detected = await save();
    await notifyDetectedDraft(detected);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    const request = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls[0][0];
    expect(request.content).toEqual({
      title: "Movimiento bancario detectado",
      body: "Toca para revisar y completar el registro",
      data: { bankAlertDraftId: detected.id },
    });
    expect(request.trigger).toBeNull();
  });

  it("sin permiso no publica el aviso y el borrador sigue en la bandeja", async () => {
    jest.mocked(Notifications.getPermissionsAsync)
      .mockResolvedValue({ granted: false } as Notifications.NotificationPermissionsStatus);
    await notifyDetectedDraft(await save());
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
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

  it("en Hogar no abre el borrador ni cambia de espacio", async () => {
    const detected = await save();
    mockSpaces = { activeSpace: { space: makeSpace({ id: "home-1", type: "household" }), role: "owner" }, isLoading: false, error: null };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: detected.id }));
    expect(hasText(tree, UNAVAILABLE)).toBe(true);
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

  it("si no cargan los espacios descarta el aviso con el mensaje en vez de una pantalla vacía", async () => {
    const detected = await save();
    mockSpaces = { activeSpace: null, isLoading: true, error: new Error("offline") };
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ bankAlertDraftId: detected.id }));
    expect(hasText(tree, UNAVAILABLE)).toBe(true);
    expect(mockReview).not.toHaveBeenCalled();
  });

  it("ignora la respuesta de un recordatorio de obligación", async () => {
    tree = await render(<BankAlertNotificationHost introVisible={false} />);
    await tap(responseFor({ personalBillSpace: "space-1" }, "bill-1"));
    expect(Notifications.clearLastNotificationResponse).not.toHaveBeenCalled();
    expect(hasText(tree, UNAVAILABLE)).toBe(false);
    expect(mockReview).not.toHaveBeenCalled();
  });
});
