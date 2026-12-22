import React from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import renderer, { act } from "react-test-renderer";

import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { markDraftSettled } from "@/src/features/bank-alerts/drafts/settledDrafts";
import { saveDetectedDraft } from "@/src/features/bank-alerts/drafts/draftStore";
import type { BankAlertDraft } from "@/src/features/bank-alerts/parseBankAlert";
import { useLogoutConfirmation } from "./useLogoutConfirmation";

const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  __esModule: true,
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
type Session = { user: { uid: string } | null; privacyConsent?: { user: { uid: string } } };
let mockSession: Session;
jest.mock("./useAuth", () => ({ useAuth: () => mockSession }));
jest.mock("@/src/components/ConfirmDialog", () => ({ ConfirmDialog: () => null }));

const KEPT = "Tus datos guardados no se eliminarán. ¿Quieres salir de tu cuenta?";
const LOST = "Tus movimientos registrados no se eliminarán. En este teléfono se borrarán las alertas pendientes en Por revisar y se apagará la detección de movimientos. ¿Quieres salir de tu cuenta?";
const FAILED = "No se pudo cerrar sesión. Tu sesión sigue abierta. Inténtalo de nuevo.";

const draft = { amountMinor: 1000 } as unknown as BankAlertDraft;
const saveDraft = async (uid: string, spaceId = "s1") =>
  (await saveDetectedDraft({ uid, spaceId, draft }))!;
const storeDetection = (channels: object) => mockStore.set("bankAlertDetection.v1", JSON.stringify({
  uid: "u1", spaceId: "s1", timezone: "America/Bogota", channels,
}));
const consent = { version: "v2", acceptedAt: 1_000 };

const handleLogout = jest.fn();
const hook = {} as { logout: ReturnType<typeof useLogoutConfirmation> };
let tree: renderer.ReactTestRenderer;
let platform: jest.ReplaceProperty<typeof Platform.OS>;

function Harness() {
  const logout = useLogoutConfirmation(handleLogout);
  Object.assign(hook, { logout });
  const { visible, message } = logout.dialog.props;
  if (visible) shown.push(message);
  return logout.dialog;
}

const dialog = () => tree.root.findByType(ConfirmDialog).props;
const tap = () => act(() => { hook.logout.requestLogout(); });
const elapse = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
// A read that answers only when the test says so.
const holdReads = () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async (key) => {
    await gate;
    return mockStore.get(key) ?? null;
  });
  return () => act(async () => { release(); await jest.advanceTimersByTimeAsync(0); });
};
// Every message the dialog showed while open.
let shown: string[];
// Lets the reads finish without reaching the 300 ms limit.
const request = async () => {
  await tap();
  await elapse(0);
};

beforeEach(() => {
  jest.useFakeTimers();
  platform = jest.replaceProperty(Platform, "OS", "android");
  shown = [];
  mockSession = { user: { uid: "u1" } };
  mockStore.clear();
  jest.mocked(SecureStore.getItemAsync).mockReset().mockImplementation(async (key) => mockStore.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockReset().mockImplementation(async (key, value) => { mockStore.set(key, value); });
  jest.mocked(SecureStore.deleteItemAsync).mockReset().mockImplementation(async (key) => { mockStore.delete(key); });
  handleLogout.mockReset().mockResolvedValue(undefined);
  act(() => { tree = renderer.create(<Harness />); });
});

afterEach(() => {
  act(() => tree.unmount());
  platform.restore();
  jest.useRealTimers();
});

it("una lectura rápida sin nada que perder abre directamente con el texto corto", async () => {
  storeDetection({});
  // Not awaited: awaiting would already let the read finish.
  void tap();
  expect(dialog().visible).toBe(false);
  await elapse(0);
  expect(dialog()).toMatchObject({ visible: true, message: KEPT });
  await elapse(300);
  expect(shown).toEqual([KEPT]);
});

it.each([["push"], ["sms"]])("una lectura rápida con el canal %s activo abre con el aviso", async (channel) => {
  storeDetection({ [channel]: channel === "sms" ? { ...consent, version: "v1" } : consent });
  await request();
  expect(dialog()).toMatchObject({ visible: true, message: LOST });
  expect(new Set(shown)).toEqual(new Set([LOST]));
});

it("avisa si hay una alerta pendiente, aunque la detección esté apagada y sea de otro espacio", async () => {
  await saveDraft("u1", "otro");
  await request();
  expect(dialog().message).toBe(LOST);
});

it("con la autorización pendiente mira las alertas de esa cuenta", async () => {
  mockSession = { user: null, privacyConsent: { user: { uid: "u1" } } };
  act(() => tree.update(<Harness />));
  await request();
  expect(dialog().message).toBe(KEPT);
  act(() => dialog().onCancel());
  await saveDraft("u1");
  await request();
  expect(dialog().message).toBe(LOST);
});

it("no cuenta las alertas de otra cuenta ni las ya resueltas", async () => {
  await saveDraft("u2");
  markDraftSettled((await saveDraft("u1")).id);
  await request();
  expect(dialog().message).toBe(KEPT);
});

it("vuelve a leer el estado cada vez que se pide el diálogo", async () => {
  await request();
  expect(dialog().message).toBe(KEPT);
  act(() => dialog().onCancel());
  storeDetection({ push: consent });
  await request();
  expect(dialog()).toMatchObject({ visible: true, message: LOST });
});

it("si la lectura tarda, abre a los 300 ms con el aviso y no lo cambia después", async () => {
  const release = holdReads();
  await tap();
  await elapse(299);
  expect(dialog().visible).toBe(false);
  await elapse(1);
  expect(dialog()).toMatchObject({ visible: true, message: LOST, loading: false });
  await release();
  expect(shown).toEqual([LOST]);
  await act(async () => dialog().onConfirm());
  expect(handleLogout).toHaveBeenCalledTimes(1);
});

it("si no puede leer abre con el aviso y deja salir", async () => {
  jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error("keystore"));
  await request();
  expect(dialog()).toMatchObject({ visible: true, message: LOST });
  await act(async () => dialog().onConfirm());
  expect(handleLogout).toHaveBeenCalledTimes(1);
  expect(dialog().visible).toBe(false);
});

it("dos toques mientras lee abren un solo diálogo", async () => {
  const release = holdReads();
  await tap();
  await elapse(100);
  await tap();
  expect(jest.getTimerCount()).toBe(1);
  await release();
  expect(dialog()).toMatchObject({ visible: true, message: KEPT });
  act(() => dialog().onCancel());
  await elapse(300);
  expect(dialog().visible).toBe(false);
  expect(shown).toEqual([KEPT]);
});

it("al desmontar limpia la espera", async () => {
  const release = holdReads();
  await tap();
  act(() => tree.unmount());
  expect(jest.getTimerCount()).toBe(0);
  await release();
});

it.each(["ios", "web"] as const)("en %s abre al momento con el texto corto y no lee nada", async (os) => {
  platform.replaceValue(os);
  storeDetection({ push: consent });
  jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error("not available"));
  // Not awaited: it must open without waiting for anything.
  void tap();
  expect(dialog()).toMatchObject({ visible: true, message: KEPT });
  await elapse(300);
  expect(shown.every((message) => message === KEPT)).toBe(true);
  expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
});

it("conserva el mensaje de fallo", async () => {
  handleLogout.mockRejectedValue(new Error("offline"));
  await request();
  await act(async () => dialog().onConfirm());
  expect(dialog()).toMatchObject({ visible: true, message: FAILED });
});
