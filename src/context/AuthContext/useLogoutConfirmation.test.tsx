import React from "react";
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
jest.mock("./useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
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
const consent = { version: "v1", acceptedAt: 1_000 };

const handleLogout = jest.fn();
const hook = {} as { logout: ReturnType<typeof useLogoutConfirmation> };
let tree: renderer.ReactTestRenderer;

function Harness() {
  const logout = useLogoutConfirmation(handleLogout);
  Object.assign(hook, { logout });
  return logout.dialog;
}

const dialog = () => tree.root.findByType(ConfirmDialog).props;
const request = () => act(async () => { hook.logout.requestLogout(); });

beforeEach(() => {
  mockStore.clear();
  jest.mocked(SecureStore.getItemAsync).mockReset().mockImplementation(async (key) => mockStore.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockReset().mockImplementation(async (key, value) => { mockStore.set(key, value); });
  jest.mocked(SecureStore.deleteItemAsync).mockReset().mockImplementation(async (key) => { mockStore.delete(key); });
  handleLogout.mockReset().mockResolvedValue(undefined);
  act(() => { tree = renderer.create(<Harness />); });
});

afterEach(() => act(() => tree.unmount()));

it("sin alertas pendientes ni detección activa conserva el texto corto", async () => {
  storeDetection({});
  await request();
  expect(dialog()).toMatchObject({ visible: true, message: KEPT });
});

it.each([["push"], ["sms"]])("avisa de lo que se pierde con el canal %s activo", async (channel) => {
  storeDetection({ [channel]: consent });
  await request();
  expect(dialog().message).toBe(LOST);
});

it("avisa si hay una alerta pendiente, aunque la detección esté apagada y sea de otro espacio", async () => {
  await saveDraft("u1", "otro");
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
  expect(dialog().message).toBe(LOST);
});

it("si no puede leer muestra el texto largo y deja salir", async () => {
  jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error("keystore"));
  await request();
  expect(dialog().message).toBe(LOST);
  await act(async () => dialog().onConfirm());
  expect(handleLogout).toHaveBeenCalledTimes(1);
  expect(dialog().visible).toBe(false);
});

it("una lectura que no responde no bloquea la salida", async () => {
  jest.mocked(SecureStore.getItemAsync).mockReturnValue(new Promise(() => {}));
  await request();
  expect(dialog()).toMatchObject({ visible: true, message: LOST, loading: false });
  await act(async () => dialog().onConfirm());
  expect(handleLogout).toHaveBeenCalledTimes(1);
});

it("conserva el mensaje de fallo", async () => {
  handleLogout.mockRejectedValue(new Error("offline"));
  await request();
  await act(async () => dialog().onConfirm());
  expect(dialog()).toMatchObject({ visible: true, message: FAILED });
});
