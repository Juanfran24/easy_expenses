import React from "react";
import { Alert, Linking, Pressable, Text } from "react-native";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useActiveSpace } from "@/src/features/spaces";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { hasSpaceRefFromServer, manageHouseholdMembership } from "@/src/data/firebase/repositories/householdMembershipRepository";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { useStore } from "@/src/store";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import Configuration from "./index";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockHandleLogout = jest.fn();

jest.mock("@/src/database", () => ({ auth: { currentUser: { uid: "u1" } } }));
jest.mock("@/src/data/firebase/repositories/householdMembershipRepository", () => ({
  hasSpaceRefFromServer: jest.fn(),
  manageHouseholdMembership: jest.fn(),
}));
jest.mock("@/src/features/spaces/hooks/useUserSpaces", () => ({ rememberHouseholdExit: jest.fn() }));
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
let client: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.clearAllMocks();
  client = createTestQueryClient();
  useStore.getState().setActiveSpaceId(null);
  (useActiveSpace as jest.Mock).mockReturnValue({
    activeSpace: { space: { baseCurrency: "COP", timezone: "America/Bogota" } },
  });
  (useNotificationPermission as jest.Mock).mockReturnValue({ data: { status: "granted" } });
});

afterEach(() => {
  act(() => tree?.unmount());
  client.clear();
  jest.restoreAllMocks();
});

const mount = () => act(() => {
  tree = renderer.create(
    <SafeAreaProvider initialMetrics={metrics}>{withQueryClient(<Configuration />, client)}</SafeAreaProvider>,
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
  expect(text("Transferir propiedad")).toBeUndefined();
});

it("pide otra confirmación cuando cambió el sucesor y conserva el historial", async () => {
  (useActiveSpace as jest.Mock).mockReturnValue({
    activeSpace: { role: "owner", space: { id: "home", type: "household" } },
    spaces: [],
  });
  const manage = jest.mocked(manageHouseholdMembership);
  manage.mockResolvedValueOnce({ kind: "candidate", uid: "ana", name: "Ana" })
    .mockResolvedValueOnce({ kind: "candidate", uid: "luz", name: "Luz" })
    .mockResolvedValueOnce({ kind: "transferred", ownerId: "luz" });
  mount();
  await act(async () => row("Transferir propiedad").props.onPress());
  expect(text("Ana")).toBeDefined();
  expect(manage.mock.calls).toEqual([[{ action: "preview", spaceId: "home" }]]);
  await act(async () => row("Confirmar transferencia").props.onPress());
  expect(text("Luz")).toBeDefined();
  expect(manage.mock.calls[1]).toEqual([{ action: "transfer", spaceId: "home", successorUid: "ana" }]);
  expect(manage).toHaveBeenCalledTimes(2);
  await act(async () => row("Confirmar transferencia").props.onPress());
  expect(manage.mock.calls[2]).toEqual([{ action: "transfer", spaceId: "home", successorUid: "luz" }]);
  expect(text("Propiedad transferida. Ya puedes salir del Hogar.")).toBeDefined();
});

it.each([["home", "personal"], ["other-home", "other-home"]])(
  "al salir limpia el Hogar y conserva el espacio activo correcto (%s)",
  async (activeId, expectedId) => {
    const home = { role: "editor", space: { id: "home", type: "household" } };
    const personal = { role: "owner", space: { id: "personal", type: "personal" } };
    (useActiveSpace as jest.Mock).mockReturnValue({ activeSpace: home, spaces: [home, personal] });
    const spacesKey = queryKeys.spaces("u1");
    const homeKey = queryKeys.transactions("home");
    useStore.getState().setActiveSpaceId(activeId);
    client.setQueryData(spacesKey, [home, personal]);
    client.setQueryData(homeKey, [{ id: "historic" }]);
    const manage = jest.mocked(manageHouseholdMembership);
    manage.mockResolvedValueOnce({ kind: "left" });
    mount();
    act(() => row("Salir del Hogar").props.onPress());
    expect(manage).not.toHaveBeenCalled();
    await act(async () => row("Confirmar salida del Hogar").props.onPress());
    expect(useStore.getState().activeSpaceId).toBe(expectedId);
    expect(client.getQueryData(homeKey)).toBeUndefined();
    expect(client.getQueryData(spacesKey)).toEqual([personal]);
  },
);

it("recupera la salida confirmada en servidor si se perdió la respuesta del callable", async () => {
  const home = { role: "editor", space: { id: "home", type: "household" } };
  const personal = { role: "owner", space: { id: "personal", type: "personal" } };
  (useActiveSpace as jest.Mock).mockReturnValue({ activeSpace: home, spaces: [home, personal] });
  useStore.getState().setActiveSpaceId("home");
  client.setQueryData(queryKeys.spaces("u1"), [home, personal]);
  client.setQueryData(queryKeys.transactions("home"), [{ id: "historic" }]);
  jest.mocked(manageHouseholdMembership).mockRejectedValueOnce(new Error("sin respuesta"));
  jest.mocked(hasSpaceRefFromServer).mockResolvedValueOnce(false);
  mount();
  act(() => row("Salir del Hogar").props.onPress());
  await act(async () => row("Confirmar salida del Hogar").props.onPress());
  expect(useStore.getState().activeSpaceId).toBe("personal");
  expect(client.getQueryData(queryKeys.spaces("u1"))).toEqual([personal]);
  expect(client.getQueryData(queryKeys.transactions("home"))).toBeUndefined();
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
