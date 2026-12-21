import React from "react";
import { Platform } from "react-native";
import { act } from "react-test-renderer";
import type { UserSpace } from "@/src/features/spaces";
import { listDetectedDrafts, saveDetectedDraft } from "./drafts/draftStore";
import { PendingAlertsEntry } from "./PendingAlertsEntry";
import { button, flush, hasText, makeSpace, press, render, texts } from "./test/bankAlertTestHelpers";

const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
jest.mock("expo-notifications", () => ({
  addNotificationReceivedListener: () => ({ remove: () => undefined }),
  getPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(),
  AndroidImportance: { HIGH: 6 },
  AndroidNotificationVisibility: { PRIVATE: 2 },
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
let mockActiveSpace: UserSpace | null = null;
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => ({ activeSpace: mockActiveSpace }) }));
jest.mock("./BankAlertReview", () => ({ BankAlertReview: () => null }));

const draft = (amountMinor: number) => ({ civilDate: "2026-12-03", civilTime: "10:15", amountMinor, merchant: "TIENDA QA" });
let platform: jest.ReplaceProperty<typeof Platform.OS>;

beforeEach(() => {
  mockStore.clear();
  mockActiveSpace = { space: makeSpace(), role: "owner" };
  platform = jest.replaceProperty(Platform, "OS", "android");
});
afterEach(() => platform.restore());

it("muestra «Por revisar (2)» con dos borradores en Personal", async () => {
  await saveDetectedDraft({ uid: "u1", spaceId: "space-1", draft: draft(4_000) });
  await saveDetectedDraft({ uid: "u1", spaceId: "space-1", draft: draft(9_000) });
  const tree = await render(<PendingAlertsEntry />);
  expect(hasText(tree, "Por revisar (2)")).toBe(true);
  // Paste import is a QA tool only: absent from normal builds.
  expect(button(tree, "Importar alerta")).toBeUndefined();
  act(() => tree.unmount());
});

it("no se muestra en Hogar ni con cero borradores", async () => {
  const empty = await render(<PendingAlertsEntry />);
  expect(texts(empty)).toEqual([]);
  expect(button(empty, "Importar alerta")).toBeUndefined();
  act(() => empty.unmount());

  await saveDetectedDraft({ uid: "u1", spaceId: "home-1", draft: draft(4_000) });
  mockActiveSpace = { space: makeSpace({ id: "home-1", name: "Hogar", type: "household" }), role: "owner" };
  const household = await render(<PendingAlertsEntry />);
  await flush();
  expect(texts(household)).toEqual([]);
  expect(button(household, "Importar alerta")).toBeUndefined();
  act(() => household.unmount());
});

it("con EXPO_PUBLIC_BANK_ALERT_QA=true aparecen «Importar alerta» y «Simular alerta detectada», que guarda el borrador fijo y publica el aviso", async () => {
  const notifications = jest.requireMock("expo-notifications");
  notifications.getPermissionsAsync.mockResolvedValue({ granted: true });
  notifications.scheduleNotificationAsync.mockReset().mockResolvedValue("id");
  const tree = await render(<PendingAlertsEntry />);
  expect(button(tree, "Simular alerta detectada")).toBeUndefined();
  expect(button(tree, "Importar alerta")).toBeUndefined();
  act(() => tree.unmount());

  process.env.EXPO_PUBLIC_BANK_ALERT_QA = "true";
  try {
    const qa = await render(<PendingAlertsEntry />);
    expect(button(qa, "Importar alerta")).toBeDefined();
    await press(qa, "Simular alerta detectada");
    const [saved] = await listDetectedDrafts("u1", "space-1");
    expect(saved.draft).toEqual({ civilDate: "2026-12-03", civilTime: "10:15", amountMinor: 4_000, merchant: "TIENDA QA" });
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
      content: expect.objectContaining({ data: { bankAlertDraftId: saved.id } }),
    }));
    expect(hasText(qa, "Por revisar (1)")).toBe(true);
    act(() => qa.unmount());
  } finally {
    delete process.env.EXPO_PUBLIC_BANK_ALERT_QA;
  }
});

describe("petición de abrir la bandeja desde el aviso", () => {
  const SHEET_TEXT = "Movimientos detectados en tus alertas bancarias. Revísalos para registrarlos en Personal.";

  it("abre «Por revisar» y da la petición por atendida", async () => {
    await saveDetectedDraft({ uid: "u1", spaceId: "space-1", draft: draft(4_000) });
    const handled = jest.fn();
    const tree = await render(<PendingAlertsEntry traySpaceId="space-1" onTrayHandled={handled} />);
    expect(hasText(tree, SHEET_TEXT)).toBe(true);
    expect(hasText(tree, "TIENDA QA")).toBe(true);
    expect(handled).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("abre la bandeja vacía si ya no queda nada por revisar", async () => {
    const tree = await render(<PendingAlertsEntry traySpaceId="space-1" onTrayHandled={jest.fn()} />);
    expect(hasText(tree, "No hay alertas por revisar.")).toBe(true);
    act(() => tree.unmount());
  });

  it("descarta la petición de otro espacio en vez de abrirla más tarde", async () => {
    mockActiveSpace = { space: makeSpace({ id: "home-1", type: "household" }), role: "owner" };
    const handled = jest.fn();
    const tree = await render(<PendingAlertsEntry traySpaceId="space-1" onTrayHandled={handled} />);
    expect(texts(tree)).toEqual([]);
    expect(handled).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
