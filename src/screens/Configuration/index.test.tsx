import React from "react";
import { Alert, Linking, Pressable, Text } from "react-native";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useActiveSpace } from "@/src/features/spaces";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import Configuration from "./index";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockHandleLogout = jest.fn();

jest.mock("@/src/database", () => ({ auth: { currentUser: { uid: "u1" } } }));
jest.mock("firebase/auth", () => ({ updateProfile: jest.fn() }));
jest.mock("@/src/utils", () => ({
  Navigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    user: { uid: "u1", displayName: "Juan", email: "juan@example.test" },
    handleLogout: mockHandleLogout,
  }),
}));
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: jest.fn() }));
jest.mock("@/src/features/spaces/ui/SpaceSwitcher", () => ({ SpaceSwitcher: () => null }));
jest.mock("@/src/features/notifications/hooks/useNotificationPermission", () => ({
  useNotificationPermission: jest.fn(),
}));

const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 24 },
};
let tree: renderer.ReactTestRenderer;

beforeEach(() => {
  jest.clearAllMocks();
  (useActiveSpace as jest.Mock).mockReturnValue({
    activeSpace: { space: { baseCurrency: "COP", timezone: "America/Bogota" } },
  });
  (useNotificationPermission as jest.Mock).mockReturnValue({ data: { status: "granted" } });
});

afterEach(() => {
  act(() => tree?.unmount());
  jest.restoreAllMocks();
});

const mount = () => act(() => {
  tree = renderer.create(
    <SafeAreaProvider initialMetrics={metrics}><Configuration /></SafeAreaProvider>,
  );
});
const text = (label: string) =>
  tree.root.findAllByType(Text).find((node) => node.props.children === label);
const row = (label: string) => {
  let node: ReactTestInstance | null = text(label) ?? null;
  while (node && node.type !== PressableType) node = node.parent;
  if (!node) throw new Error(`No se encontró la fila: ${label}`);
  return node;
};

it.each([["Categorías", "CategoryManagement"], ["Cuentas", "Accounts"]])(
  "abre la ruta v2 desde %s",
  (label, route) => {
    mount();
    act(() => row(label).props.onPress());
    expect(mockNavigate.mock.calls).toEqual([[route]]);
  },
);

it("permite volver desde Configuración", () => {
  mount();
  const back = tree.root.findAllByType(PressableType)
    .find((entry) => entry.props.accessibilityLabel === "Volver")!;
  act(() => back.props.onPress());
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

it("presenta el borrado de usuario como no disponible y sin manejador", () => {
  mount();
  const button = row("Eliminar cuenta de usuario");
  expect(button.props.disabled).toBe(true);
  expect(button.props.accessibilityState.disabled).toBe(true);
  expect(button.props.onPress).toBeUndefined();
  expect(text("Esta función todavía no está disponible")).toBeDefined();
});

it("muestra el selector actual y los datos de solo lectura del espacio", () => {
  mount();
  expect(tree.root.findByType(SpaceSwitcher).props.variant).toBe("home");
  expect(text("COP")).toBeDefined();
  expect(text("America/Bogota")).toBeDefined();
});

it("no cierra sesión hasta confirmar", async () => {
  let confirm: (() => void) | undefined;
  jest.spyOn(Alert, "alert").mockImplementation((_title, _message, actions) => {
    confirm = actions?.find((action) => action.text === "Cerrar sesión")?.onPress;
  });
  mount();
  act(() => row("Cerrar sesión").props.onPress());
  expect(confirm).toBeDefined();
  expect(mockHandleLogout).not.toHaveBeenCalled();
  await act(async () => confirm?.());
  expect(mockHandleLogout).toHaveBeenCalledTimes(1);
});

it.each([
  ["granted", "Activadas"],
  ["denied", "Desactivadas"],
  ["undetermined", "Permiso no solicitado"],
])("muestra el permiso de notificaciones %s", (status, label) => {
  (useNotificationPermission as jest.Mock).mockReturnValue({ data: { status } });
  mount();
  expect(text(label)).toBeDefined();
});

it("abre Ajustes del dispositivo mediante la fila de notificaciones", async () => {
  const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
  mount();
  await act(async () => row("Notificaciones").props.onPress());
  expect(openSettings).toHaveBeenCalledTimes(1);
});
