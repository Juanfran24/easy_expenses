import React from "react";
import { Pressable, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import renderer, { act } from "react-test-renderer";
import type { User } from "firebase/auth";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AccountDeletionScreen } from "./AccountDeletionScreen";
import { cleanUpDeletedAccount, getPendingReceipt, savePendingReceipt } from "./device";
import { reauthenticateForDeletion } from "./reauthenticate";
import { getDeletionStatus, loadDeletionPreview, requestAccountDeletion } from "./repository";

jest.mock("./device", () => ({
  getPendingReceipt: jest.fn(),
  getLatestReceipt: jest.fn().mockResolvedValue(null),
  savePendingReceipt: jest.fn(),
  cleanUpDeletedAccount: jest.fn(),
}));
jest.mock("./reauthenticate", () => ({ reauthenticateForDeletion: jest.fn() }));
jest.mock("@/src/database", () => ({ auth: { currentUser: null } }));
jest.mock("@/src/data/firebase/householdFunctions", () => ({}));
jest.mock("./repository", () => ({
  ...jest.requireActual("./repository"),
  loadDeletionPreview: jest.fn(),
  requestAccountDeletion: jest.fn(),
  getDeletionStatus: jest.fn(),
}));

const uid = "synthetic-user";
const receipt = "a".repeat(64);
const confirmation = "b".repeat(64);
const user = { uid, providerData: [{ providerId: "password" }] } as User;
const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 24 },
};

it("requiere confirmación y reautenticación antes de enviar; conserva el comprobante sin cachear la contraseña", async () => {
  jest.mocked(getPendingReceipt).mockResolvedValue(null);
  jest.mocked(loadDeletionPreview).mockResolvedValue({
    personalCount: 1, legacyCount: 0, confirmation, receipt, personalIds: ["personal-id"], notificationIds: ["reminder-id"],
    households: [
      { spaceId: "shared", name: "Casa Laurel", action: "transfer", successor: { uid: "successor", name: "María Ríos" } },
      { spaceId: "solo", name: "Apartamento 402", action: "close" },
      { spaceId: "guest", name: "Hogar del Parque", action: "leave" },
    ],
  });
  jest.mocked(reauthenticateForDeletion).mockResolvedValueOnce(false);
  jest.mocked(requestAccountDeletion).mockResolvedValue("pending");
  const client = createTestQueryClient();
  const onClose = jest.fn();
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<SafeAreaProvider initialMetrics={metrics}>
      {withQueryClient(<AccountDeletionScreen user={user} mode="request" onClose={onClose} />, client)}
    </SafeAreaProvider>);
  });
  const button = (title: string) => tree.root.findAllByType(AppButton).find((node) => node.props.title === title)!;
  const field = (label: string) => tree.root.findAllByType(TextField).find((node) => node.props.label === label)!;
  const texts = () => tree.root.findAllByType(Text).map((node) => node.props.children);
  try {
    expect(texts()).toEqual(expect.arrayContaining([
      "Qué se eliminará", "Qué pasa con tus otros espacios",
      "Cambia de propietario", "Se cerrará", "Sales de este espacio",
    ]));
    expect(button("Continuar").props.disabled).toBe(true);
    act(() => tree.root.findAllByType(PressableType).find((node) => node.props.accessibilityRole === "checkbox")!.props.onPress());
    act(() => button("Continuar").props.onPress());
    expect(texts()).toContain("Confirma tu identidad");
    act(() => button("Volver al resumen").props.onPress());
    expect(button("Continuar").props.disabled).toBe(true);
    act(() => tree.root.findAllByType(PressableType).find((node) => node.props.accessibilityRole === "checkbox")!.props.onPress());
    act(() => button("Continuar").props.onPress());
    const close = tree.root.findAllByType(PressableType).find((node) => node.props.accessibilityLabel === "Volver");
    expect(close?.props.onPress).toBe(onClose);
    expect(requestAccountDeletion).not.toHaveBeenCalled();
    act(() => field("Contraseña actual").props.onChangeText("synthetic-password"));
    await act(async () => button("Solicitar eliminación").props.onPress());
    expect(requestAccountDeletion).not.toHaveBeenCalled();
    expect(savePendingReceipt).not.toHaveBeenCalled();

    jest.mocked(reauthenticateForDeletion).mockRejectedValueOnce(new Error("auth/invalid-credential"));
    act(() => field("Contraseña actual").props.onChangeText("otra"));
    await act(async () => button("Solicitar eliminación").props.onPress());
    expect(texts()).toContain("No pudimos confirmar la solicitud. Revisa tu contraseña y tu conexión, e inténtalo de nuevo.");
    expect(requestAccountDeletion).not.toHaveBeenCalled();

    jest.mocked(reauthenticateForDeletion).mockResolvedValueOnce(true);
    act(() => field("Contraseña actual").props.onChangeText("synthetic-password"));
    await act(async () => button("Solicitar eliminación").props.onPress());
    expect(requestAccountDeletion).toHaveBeenCalledWith(confirmation, receipt);
    expect(savePendingReceipt).toHaveBeenCalledWith(uid, { receipt, personalIds: ["personal-id"], notificationIds: ["reminder-id"] });
    expect(cleanUpDeletedAccount).toHaveBeenCalledWith(uid);
    expect(texts()).toEqual(expect.arrayContaining(["Solicitud recibida", "Tu comprobante", receipt]));
    expect(button("Compartir comprobante")).toBeDefined();
    expect(client.getMutationCache().getAll().map((mutation) => mutation.state.variables)).not.toContainEqual(
      expect.objectContaining({ credential: expect.anything() }),
    );
  } finally {
    act(() => tree.unmount());
    client.clear();
  }
});

it("consulta por comprobante sin sesión y distingue revisión y finalización", async () => {
  jest.mocked(getDeletionStatus).mockResolvedValueOnce("review").mockResolvedValueOnce("completed");
  const client = createTestQueryClient();
  const onClose = jest.fn();
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<SafeAreaProvider initialMetrics={metrics}>
      {withQueryClient(<AccountDeletionScreen user={null} mode="status" onClose={onClose} />, client)}
    </SafeAreaProvider>);
  });
  const button = () => tree.root.findAllByType(AppButton).find((node) => node.props.title === "Consultar estado")!;
  const texts = () => tree.root.findAllByType(Text).map((node) => node.props.children);
  try {
    expect(button().props.disabled).toBe(true);
    const input = tree.root.findByType(TextField);
    expect(input.props.label).toBe("Código del comprobante");
    act(() => input.props.onChangeText(receipt));
    await act(async () => button().props.onPress());
    expect(jest.mocked(getDeletionStatus).mock.calls[0][0]).toBe(receipt);
    expect(texts()).toContain("En revisión");
    await act(async () => button().props.onPress());
    expect(texts()).toContain("Completada");
    const close = tree.root.findAllByType(AppButton).find((node) => node.props.title === "Cerrar")!;
    expect(close.props.variant).toBe("secondary");
    act(() => close.props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
  } finally {
    act(() => tree.unmount());
    client.clear();
  }
});
