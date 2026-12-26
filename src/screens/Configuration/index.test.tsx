import React from "react";
import { Linking, Platform, Pressable, Share, Text } from "react-native";
import renderer, { act, type ReactTestInstance } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { usePreventRemove } from "@react-navigation/native";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useActiveSpace } from "@/src/features/spaces";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { hasSpaceRefFromServer, manageHouseholdMembership } from "@/src/data/firebase/repositories/householdMembershipRepository";
import { observeSpaceMembership } from "@/src/data/firebase/repositories/spacesRepository";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { useStore } from "@/src/store";
import type { SpaceRole } from "@/src/models/Space";
import type { UserSpace } from "@/src/features/spaces/hooks/useUserSpaces";
import { TextField } from "@/src/components/TextField";
import { SelectField } from "@/src/components/SelectField";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import AppBarMenu from "@/src/components/AppBarMenu";
import { AppDialog } from "@/src/components/AppDialog";
import { contactSupport } from "@/src/features/support/contactSupport";
import { rememberHouseholdRejoin } from "@/src/features/spaces/hooks/useUserSpaces";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import Configuration from "./index";
import { HouseholdMembershipActions } from "./HouseholdMembershipActions";
import { HouseholdDetail, Spaces } from "./Spaces";
import CreateHousehold from "./CreateHousehold";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockDispatch = jest.fn();
const mockHandleLogout = jest.fn();
const mockOpenAccountDeletion = jest.fn();
const testUser = { uid: "u1", displayName: "Juan", email: "juan@example.test" };
let mockCurrentUser = testUser;

jest.mock("@/src/database", () => ({ auth: { get currentUser() { return mockCurrentUser; } } }));
jest.mock("@/src/data/firebase/repositories/householdMembershipRepository", () => ({
  hasSpaceRefFromServer: jest.fn(),
  manageHouseholdMembership: jest.fn(),
  newHouseholdRequestId: () => "abcde12345abcde12345",
}));
jest.mock("@/src/features/spaces/hooks/useUserSpaces", () => ({
  rememberHouseholdExit: jest.fn(), rememberHouseholdRejoin: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({ observeSpaceMembership: jest.fn() }));
jest.mock("firebase/auth", () => ({ updateProfile: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn() }));
jest.mock("@/src/utils", () => ({
  Navigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, dispatch: mockDispatch }),
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    user: mockCurrentUser,
    handleLogout: mockHandleLogout,
  }),
}));
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: jest.fn() }));
jest.mock("@/src/features/account-deletion/entry", () => ({
  useOpenAccountDeletion: () => mockOpenAccountDeletion,
}));
jest.mock("@/src/features/support/contactSupport", () => ({ contactSupport: jest.fn() }));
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
  mockCurrentUser = testUser;
  jest.mocked(manageHouseholdMembership).mockReset();
  jest.mocked(hasSpaceRefFromServer).mockReset();
  client = createTestQueryClient();
  useStore.getState().setActiveSpaceId(null);
  (useActiveSpace as jest.Mock).mockReturnValue({
    activeSpace: { space: { baseCurrency: "COP", timezone: "America/Bogota" } },
    spaces: [],
  });
  (useNotificationPermission as jest.Mock).mockReturnValue({ data: { status: "granted" } });
});

afterEach(() => {
  act(() => tree?.unmount());
  client.clear();
  jest.restoreAllMocks();
});

const mount = (content = <Configuration />) => act(() => {
  tree = renderer.create(
    <SafeAreaProvider initialMetrics={metrics}>{withQueryClient(content, client)}</SafeAreaProvider>,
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

it.each([["Categorías", "CategoryManagement"], ["Cuentas", "Accounts"], ["Espacios", "Spaces"]])(
  "abre la ruta v2 desde %s",
  (label, route) => {
    mount();
    act(() => row(label).props.onPress());
    expect(mockNavigate.mock.calls).toEqual([[route]]);
  },
);

it.each(["android", "ios"] as const)("ofrece la detección de movimientos solo en Android (%s)", (os) => {
  const platform = jest.replaceProperty(Platform, "OS", os);
  try {
    mount();
    if (os === "ios") {
      expect(text("Detección de movimientos")).toBeUndefined();
      return;
    }
    act(() => row("Detección de movimientos").props.onPress());
    expect(mockNavigate.mock.calls).toEqual([["BankAlertDetection"]]);
  } finally {
    platform.restore();
  }
});

it("permite volver desde Configuración", () => {
  mount();
  const back = tree.root.findAllByType(PressableType)
    .find((entry) => entry.props.accessibilityLabel === "Volver")!;
  act(() => back.props.onPress());
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

it("abre la vista previa de eliminación desde Acceso y datos", () => {
  mount();
  const button = row("Eliminar cuenta");
  expect(button.props.accessibilityState.disabled).toBe(false);
  act(() => button.props.onPress());
  expect(mockOpenAccountDeletion).toHaveBeenCalledTimes(1);
});

it("ofrece soporte, política y términos en Ayuda y privacidad", async () => {
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = "https://example.test/privacidad";
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined);
  mount();
  expect(text("Cuéntanos qué falló o qué no se entiende")).toBeDefined();
  act(() => row("Escribir a soporte").props.onPress());
  expect(contactSupport).toHaveBeenCalledWith("help");
  await act(async () => row("Política de privacidad").props.onPress());
  await act(async () => row("Términos de uso").props.onPress());
  expect(openURL.mock.calls).toEqual([["https://example.test/privacidad"], ["https://example.test/terminos"]]);
  expect(alert).not.toHaveBeenCalled();
  openURL.mockRejectedValueOnce(new Error("No hay navegador"));
  await act(async () => row("Términos de uso").props.onPress());
  expect(alert).toHaveBeenCalledWith("No pudimos abrir los Términos de uso", expect.any(String));
});

it("muestra el selector actual y los datos de solo lectura del espacio", () => {
  mount();
  expect(tree.root.findByType(SpaceSwitcher).props.variant).toBe("home");
  expect(text("COP")).toBeDefined();
  expect(text("Hora de Colombia")).toBeDefined();
  expect(text("Pasar el espacio a otra persona")).toBeUndefined();
});
const homeEntry = (role: SpaceRole): UserSpace => ({
  role,
  space: {
    id: "home", type: "household", name: "Hogar Luna", baseCurrency: "COP",
    timezone: "America/Bogota", ownerId: "u1", createdAt: new Date(0), updatedAt: new Date(0), schemaVersion: 2,
  },
});
const mountDetail = (role: SpaceRole, onSubscribe?: (onRole: (role: SpaceRole | null) => void) => void) => {
  (useActiveSpace as jest.Mock).mockReturnValue({ spaces: [homeEntry(role)] });
  jest.mocked(observeSpaceMembership).mockImplementation((_uid, _id, onRole) => {
    onRole(role);
    onSubscribe?.(onRole);
    return jest.fn();
  });
  const props = { route: { key: "home-route", name: "HouseholdDetail", params: { spaceId: "home" } } } as React.ComponentProps<typeof HouseholdDetail>;
  return mount(<HouseholdDetail {...props} />);
};

const invitation = "aB0123456789_-aB0123456789_-abcd";

it.each([["personal", "Personal"], ["home", "Hogar Luna"]])(
  "marca solo la fila del espacio activo %s",
  (activeSpaceId, expectedName) => {
    const personal: UserSpace = {
      role: "owner",
      space: { ...homeEntry("owner").space, id: "personal", type: "personal", name: "Personal" },
    };
    (useActiveSpace as jest.Mock).mockReturnValue({ spaces: [personal, homeEntry("editor")], activeSpaceId });
    mount(<Spaces />);
    const markers = tree.root.findAllByType(Text).filter((node) => node.props.children === "En uso");
    expect(markers).toHaveLength(1);
    expect(markers[0].parent?.parent?.findAllByType(Text).map((node) => node.props.children)).toContain(expectedName);
    expect(text("Registrar y editar · COP")).toBeDefined();
  },
);

it("muestra moneda y zona en el detalle tras confirmar el acceso", async () => {
  jest.mocked(manageHouseholdMembership).mockResolvedValue({ kind: "members", members: [] });
  await act(async () => { mountDetail("viewer"); });
  expect(text("Tu rol: Solo mirar")).toBeDefined();
  expect(text("COP · Hora de Colombia")).toBeDefined();
});

it("consultar un Hogar navega con su ID sin cambiar el espacio activo", () => {
  useStore.getState().setActiveSpaceId("personal");
  (useActiveSpace as jest.Mock).mockReturnValue({
    spaces: [homeEntry("editor")], activeSpaceId: "personal",
  });
  mount(<Spaces />);
  act(() => row("Hogar Luna").props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith("HouseholdDetail", { spaceId: "home" });
  expect(useStore.getState().activeSpaceId).toBe("personal");
});

it("ofrece Crear espacio aunque el usuario sea lector de otro Hogar", () => {
  useStore.getState().setActiveSpaceId("home");
  (useActiveSpace as jest.Mock).mockReturnValue({ spaces: [homeEntry("viewer")], activeSpaceId: "home" });
  mount(<Spaces />);
  act(() => row("Crear espacio").props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith("CreateHousehold");
  expect(useStore.getState().activeSpaceId).toBe("home");
});

it("ofrece una salida explícita al crear un Hogar", () => {
  mount(<CreateHousehold />);
  act(() => row("Cancelar").props.onPress());
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

it("pide confirmación al descartar un código de invitación escrito", () => {
  mount(<Spaces />);
  act(() => row("Unirme a un espacio").props.onPress());
  act(() => tree.root.findByType(TextField).props.onChangeText(invitation));
  act(() => row("Cancelar").props.onPress());
  const dialog = tree.root.findByType(ConfirmDialog);
  expect(dialog.props.title).toBe("¿Salir sin guardar?");
  act(() => dialog.props.onConfirm());
  expect(tree.root.findByType(BottomSheet).props.visible).toBe(false);
  expect(manageHouseholdMembership).not.toHaveBeenCalled();
});

it("crea en la moneda elegida, reintenta con la misma solicitud y conserva el espacio activo", async () => {
  const personal = { role: "owner", space: {
    ...homeEntry("owner").space, id: "personal", type: "personal", baseCurrency: "USD", timezone: "Europe/Madrid",
  } };
  (useActiveSpace as jest.Mock).mockReturnValue({ spaces: [personal, homeEntry("viewer")] });
  useStore.getState().setActiveSpaceId("home");
  const create = jest.mocked(manageHouseholdMembership);
  create.mockRejectedValueOnce(new Error("sin respuesta")).mockResolvedValueOnce({
    kind: "household-created", spaceId: `household_${"a".repeat(64)}`,
  });
  const invalidate = jest.spyOn(client, "invalidateQueries");
  mount(<CreateHousehold />);
  const field = (label: string) => tree.root.findAllByType(SelectField).find((entry) => entry.props.label === label)!;
  const submit = () => tree.root.findAllByType(AppButton)
    .find(({ props }) => props.title === "Crear espacio" || props.title === "Reintentar")!.props.onPress();
  expect(field("Moneda").props.value).toBe("USD");
  expect(field("Moneda").props.options.map(({ value }: { value: string }) => value)).toEqual(["COP", "USD", "EUR"]);
  expect(field("Zona horaria").props.value).toBe("Europe/Madrid");
  await act(async () => submit());
  expect(create).not.toHaveBeenCalled();
  act(() => tree.root.findByType(TextField).props.onChangeText("Casa del Parque"));
  act(() => field("Moneda").props.onChange("EUR"));
  await act(async () => submit());
  expect(mockGoBack).not.toHaveBeenCalled();
  await act(async () => submit());
  expect(create.mock.calls).toEqual(Array(2).fill([{
    action: "createHousehold", name: "Casa del Parque", baseCurrency: "EUR", timezone: "Europe/Madrid",
    requestId: "abcde12345abcde12345",
  }]));
  expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.spaces("u1"), exact: true });
  expect(useStore.getState().activeSpaceId).toBe("home");
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

it("permite pegar un código desde Personal y reintentar sin cambiar el espacio activo", async () => {
  useStore.getState().setActiveSpaceId("personal");
  const manage = jest.mocked(manageHouseholdMembership);
  manage.mockRejectedValueOnce(new Error("sin respuesta"))
    .mockResolvedValueOnce({ kind: "joined", spaceId: "home", role: "viewer" });
  mount(<Spaces />);
  act(() => row("Unirme a un espacio").props.onPress());
  const field = tree.root.findAllByType(TextField).find((node) => node.props.label === "Código de invitación");
  act(() => field!.props.onChangeText("corto"));
  // A notification tap can remove this screen from under the sheet: ask first.
  expect(jest.mocked(usePreventRemove).mock.lastCall?.[0]).toBe(true);
  await act(async () => row("Unirme").props.onPress());
  expect(manage).not.toHaveBeenCalled();
  // WhatsApp copia el mensaje compartido completo, no solo el código.
  act(() => field!.props.onChangeText(`Usa este código en Platario → Configuración → Espacios → Unirme a un espacio:\n${invitation} `));
  await act(async () => row("Unirme").props.onPress());
  expect(text("No pudimos unirte al espacio. Inténtalo otra vez con el mismo código.")).toBeDefined();
  await act(async () => row("Unirme").props.onPress());
  expect(manage).toHaveBeenLastCalledWith({ action: "acceptInvite", code: invitation });
  expect(rememberHouseholdRejoin).toHaveBeenCalledWith(expect.objectContaining({ uid: "u1" }), "home");
  expect(text("Para usarlo, toca el nombre del espacio en Inicio.")).toBeDefined();
  expect(useStore.getState().activeSpaceId).toBe("personal");
});

it("pide otra invitación si Firebase confirma que el código dejó de estar disponible", async () => {
  jest.mocked(manageHouseholdMembership)
    .mockRejectedValueOnce(new FirebaseError("functions/failed-precondition", "expired"));
  mount(<Spaces />);
  act(() => row("Unirme a un espacio").props.onPress());
  const field = tree.root.findAllByType(TextField).find((node) => node.props.label === "Código de invitación");
  act(() => field!.props.onChangeText(invitation));
  await act(async () => row("Unirme").props.onPress());
  expect(text("Este código ya no está disponible. Pide una invitación nueva.")).toBeDefined();
  expect(rememberHouseholdRejoin).not.toHaveBeenCalled();
});

it("ignora un canje confirmado para una cuenta que ya cambió de sesión", async () => {
  let resolve!: (value: Awaited<ReturnType<typeof manageHouseholdMembership>>) => void;
  jest.mocked(manageHouseholdMembership).mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  mount(<Spaces />);
  act(() => row("Unirme a un espacio").props.onPress());
  const field = tree.root.findAllByType(TextField).find((node) => node.props.label === "Código de invitación");
  act(() => field!.props.onChangeText(invitation));
  act(() => row("Unirme").props.onPress());
  mockCurrentUser = { ...testUser, uid: "u2" };
  await act(async () => resolve({ kind: "joined", spaceId: "home", role: "viewer" }));
  expect(rememberHouseholdRejoin).not.toHaveBeenCalled();
  expect(text("Para usarlo, toca el nombre del espacio en Inicio.")).toBeUndefined();
});

it.each(["editor", "viewer"] as const)("a quien no es propietario (%s) solo le deja reportar", async (role) => {
  const joinedAt = { seconds: 1, nanoseconds: 0 };
  jest.mocked(manageHouseholdMembership).mockResolvedValueOnce({
    kind: "members", members: [{ uid: "ana", name: "Ana", role: "owner", joinedAt, version: joinedAt }],
  });
  await act(async () => mountDetail(role));
  expect(text("Ana")).toBeDefined();
  expect(text("Propietario")).toBeDefined();
  expect(text("Crear invitación")).toBeUndefined();
  expect(text("Invitar a alguien")).toBeUndefined();
  expect(text("Ver invitaciones")).toBeUndefined();
  act(() => row("Ana").props.onPress());
  expect(tree.root.findByType(BottomSheet).props).toMatchObject({ visible: true, title: "Ana" });
  expect(text("Cambiar lo que puede hacer")).toBeUndefined();
  expect(text("Quitar de Hogar Luna")).toBeUndefined();
  act(() => row("Reportar un problema").props.onPress());
  expect(jest.mocked(contactSupport).mock.calls).toEqual([["report"]]);
  expect(tree.root.findAllByType(BottomSheet)).toHaveLength(0);
});

it("la propia persona no se puede tocar en la lista", async () => {
  const joinedAt = { seconds: 1, nanoseconds: 0 };
  jest.mocked(manageHouseholdMembership).mockResolvedValueOnce({
    kind: "members", members: [{ uid: "u1", name: "Juan", role: "owner", joinedAt, version: joinedAt }],
  });
  await act(async () => mountDetail("owner"));
  expect(() => row("Juan (tú)")).toThrow();
});

it("dice qué puede hacer la persona y desde cuándo está en el espacio", async () => {
  const joined = (date: Date) => ({ seconds: date.getTime() / 1000, nanoseconds: 0 });
  const year = new Date().getFullYear();
  const [recent, old] = [joined(new Date(year, 0, 3, 12)), joined(new Date(2025, 11, 3, 12))];
  jest.mocked(manageHouseholdMembership).mockResolvedValueOnce({ kind: "members", members: [
    { uid: "ana", name: "Ana", role: "editor", joinedAt: recent, version: recent },
    { uid: "luz", name: "Luz", role: "viewer", joinedAt: old, version: old },
  ] });
  await act(async () => mountDetail("owner"));
  act(() => row("Ana").props.onPress());
  expect(text("Registrar y editar · en Hogar Luna desde el 3 de enero")).toBeDefined();
  act(() => tree.root.findAllByType(BottomSheet).find((sheet) => sheet.props.title === "Ana")!.props.onClose());
  act(() => row("Luz").props.onPress());
  expect(text("Solo mirar · en Hogar Luna desde el 3 de diciembre de 2025")).toBeDefined();
});

it("cierra la hoja y oculta datos si se pierde acceso al Hogar consultado", async () => {
  let publish: (role: SpaceRole | null) => void = () => {};
  jest.mocked(manageHouseholdMembership).mockResolvedValue({ kind: "members", members: [] });
  await act(async () => mountDetail("owner", (onRole) => { publish = onRole; }));
  act(() => row("Invitar a alguien").props.onPress());
  expect(text("Crear invitación")).toBeDefined();
  act(() => publish(null));
  expect(text("Ya no tienes acceso a este espacio.")).toBeDefined();
  expect(text("Crear invitación")).toBeUndefined();
  expect(tree.root.findAllByType(BottomSheet)).toHaveLength(0);
});

describe("salir de la pantalla con una invitación a medias", () => {
  const guard = () => jest.mocked(usePreventRemove).mock.lastCall!;
  const leave = { type: "NAVIGATE" };
  const tryToLeave = () => act(() => guard()[1]({ data: { action: leave } } as never));
  const created = { kind: "invite-created" as const, inviteId: "a".repeat(64), role: "viewer" as const, expiresAt: 1800604800000, code: invitation };
  const open = async (createInvite: () => Promise<typeof created>) => {
    jest.mocked(manageHouseholdMembership).mockImplementation(async (input) =>
      input.action === "createInvite" ? createInvite() : { kind: "members", members: [] });
    await act(async () => mountDetail("owner"));
    act(() => row("Invitar a alguien").props.onPress());
    expect(guard()[0]).toBe(false);
  };

  it("pregunta con cambios sin guardar", async () => {
    await open(async () => created);
    act(() => row("Registrar y editar").props.onPress());
    expect(guard()[0]).toBe(true);
    tryToLeave();
    expect(text("¿Salir sin guardar?")).toBeDefined();
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it("pregunta mientras la invitación se está creando", async () => {
    let resolve!: (value: typeof created) => void;
    await open(() => new Promise((done) => { resolve = done; }));
    act(() => row("Solo mirar").props.onPress());
    act(() => row("Crear invitación").props.onPress());
    expect(guard()[0]).toBe(true);
    tryToLeave();
    expect(text("¿Salir sin guardar?")).toBeDefined();
    expect(mockDispatch).not.toHaveBeenCalled();
    await act(async () => resolve(created));
  });

  it("pregunta con el código recién creado, pero cerrar la hoja a mano sigue siendo directo", async () => {
    await open(async () => created);
    act(() => row("Solo mirar").props.onPress());
    await act(async () => row("Crear invitación").props.onPress());
    expect(text(invitation)).toBeDefined();
    expect(guard()[0]).toBe(true);
    tryToLeave();
    expect(text(invitation)).toBeDefined();
    expect(mockDispatch).not.toHaveBeenCalled();
    act(() => tree.root.findByType(ConfirmDialog).props.onConfirm());
    expect(mockDispatch).toHaveBeenCalledWith(leave);

    act(() => tree.root.findByType(BottomSheet).props.onClose());
    expect(tree.root.findAllByType(ConfirmDialog)).toHaveLength(0);
    expect(text(invitation)).toBeUndefined();
    expect(guard()[0]).toBe(false);
  });
});

it("permite crear, compartir y revocar una invitación y exige confirmación para cambiar el rol", async () => {
  const timestamp = { seconds: 1, nanoseconds: 0 };
  const invite = { inviteId: "a".repeat(64), role: "viewer" as const, expiresAt: 1800604800000 };
  const manage = jest.mocked(manageHouseholdMembership).mockImplementation(async (input) => {
    switch (input.action) {
      case "listMembers": return { kind: "members", members: [{ uid: "ana", name: "Ana", role: "editor", joinedAt: timestamp, version: timestamp }] };
      case "listInvites": return { kind: "invites", invites: [invite] };
      case "createInvite": return { kind: "invite-created", ...invite, code: invitation };
      case "revokeInvite": return { kind: "invite-revoked" };
      case "removeMember": return { kind: "member-removed" };
      default: return { kind: "role-changed" };
    }
  });
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction });
  await act(async () => mountDetail("owner"));
  act(() => row("Invitar a alguien").props.onPress());
  const options = () => tree.root.findAllByType(PressableType)
    .filter(({ props }) => props.accessibilityRole === "radio").map(({ props }) => props);
  // Nobody is invited with a permission that was not chosen.
  expect(options().map(({ accessibilityRole, accessibilityState }) => [accessibilityRole, accessibilityState.checked]))
    .toEqual([["radio", false], ["radio", false]]);
  expect(row("Crear invitación").props.accessibilityState.disabled).toBe(true);
  act(() => options()[1].onPress());
  expect(options().map(({ accessibilityState }) => accessibilityState.checked)).toEqual([false, true]);
  expect(row("Crear invitación").props.accessibilityState.disabled).toBe(false);
  await act(async () => row("Crear invitación").props.onPress());
  expect(manage).toHaveBeenCalledWith({ action: "createInvite", spaceId: "home", role: "viewer" });
  expect(text(invitation)).toBeDefined();
  await act(async () => row("Compartir código").props.onPress());
  expect(share).toHaveBeenCalledWith({ message: expect.stringContaining(invitation) });
  act(() => tree.root.findByType(BottomSheet).props.onClose());
  expect(text(invitation)).toBeUndefined();
  await act(async () => row("Ver invitaciones").props.onPress());
  await act(async () => row("Cancelar invitación").props.onPress());
  expect(manage).toHaveBeenCalledWith({ action: "revokeInvite", spaceId: "home", inviteId: invite.inviteId });
  act(() => tree.root.findByType(BottomSheet).props.onClose());
  act(() => row("Ana").props.onPress());
  act(() => row("Cambiar lo que puede hacer").props.onPress());
  expect(text("Ana pasará de «Registrar y editar» a «Solo mirar».")).toBeDefined();
  expect(manage.mock.calls.some(([input]) => input.action === "changeRole")).toBe(false);
  await act(async () => row("Sí, cambiar").props.onPress());
  expect(manage).toHaveBeenCalledWith({
    action: "changeRole", spaceId: "home", memberUid: "ana", role: "viewer",
    expected: { role: "editor", joinedAt: timestamp, version: timestamp },
  });
  act(() => row("Ana").props.onPress());
  act(() => row("Quitar de Hogar Luna").props.onPress());
  expect(text("Ana perderá el acceso. Lo que registró se queda en el espacio.")).toBeDefined();
  expect(manage.mock.calls.some(([input]) => input.action === "removeMember")).toBe(false);
  await act(async () => row("Sí, quitar").props.onPress());
  expect(manage).toHaveBeenCalledWith({
    action: "removeMember", spaceId: "home", memberUid: "ana",
    expected: { role: "editor", joinedAt: timestamp, version: timestamp },
  });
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
  mount(<HouseholdMembershipActions entry={homeEntry("owner")} uid="u1" personalSpaceId={null} />);
  await act(async () => row("Pasar el espacio a otra persona").props.onPress());
  expect(text("Ana")).toBeDefined();
  expect(manage.mock.calls).toEqual([[{ action: "preview", spaceId: "home" }]]);
  await act(async () => row("Sí, pasar el espacio").props.onPress());
  expect(text("Luz")).toBeDefined();
  expect(manage.mock.calls[1]).toEqual([{ action: "transfer", spaceId: "home", successorUid: "ana" }]);
  expect(manage).toHaveBeenCalledTimes(2);
  await act(async () => row("Sí, pasar el espacio").props.onPress());
  expect(manage.mock.calls[2]).toEqual([{ action: "transfer", spaceId: "home", successorUid: "luz" }]);
  expect(text("Listo. Ya puedes salir de este espacio.")).toBeDefined();
});

it.each([["home", "personal"], ["other-home", "other-home"]])(
  "al salir limpia el Hogar y conserva el espacio activo correcto (%s)",
  async (activeId, expectedId) => {
    const home = homeEntry("editor");
    const personal = { role: "owner", space: { id: "personal", type: "personal" } };
    (useActiveSpace as jest.Mock).mockReturnValue({ activeSpace: home, spaces: [home, personal] });
    const spacesKey = queryKeys.spaces("u1");
    const homeKey = queryKeys.transactions("home");
    useStore.getState().setActiveSpaceId(activeId);
    client.setQueryData(spacesKey, [home, personal]);
    client.setQueryData(homeKey, [{ id: "historic" }]);
    const manage = jest.mocked(manageHouseholdMembership);
    manage.mockResolvedValueOnce({ kind: "left" });
    mount(<HouseholdMembershipActions entry={home} uid="u1" personalSpaceId="personal" />);
    act(() => row("Salir de este espacio").props.onPress());
    expect(manage).not.toHaveBeenCalled();
    await act(async () => row("Sí, salir").props.onPress());
    expect(useStore.getState().activeSpaceId).toBe(expectedId);
    expect(client.getQueryData(homeKey)).toBeUndefined();
    expect(client.getQueryData(spacesKey)).toEqual([personal]);
  },
);

it("recupera la salida confirmada en servidor si se perdió la respuesta del callable", async () => {
  const home = homeEntry("editor");
  const personal = { role: "owner", space: { id: "personal", type: "personal" } };
  (useActiveSpace as jest.Mock).mockReturnValue({ activeSpace: home, spaces: [home, personal] });
  useStore.getState().setActiveSpaceId("home");
  client.setQueryData(queryKeys.spaces("u1"), [home, personal]);
  client.setQueryData(queryKeys.transactions("home"), [{ id: "historic" }]);
  jest.mocked(manageHouseholdMembership).mockRejectedValueOnce(new Error("sin respuesta"));
  jest.mocked(hasSpaceRefFromServer).mockResolvedValueOnce(false);
  mount(<HouseholdMembershipActions entry={home} uid="u1" personalSpaceId="personal" />);
  act(() => row("Salir de este espacio").props.onPress());
  await act(async () => row("Sí, salir").props.onPress());
  expect(useStore.getState().activeSpaceId).toBe("personal");
  expect(client.getQueryData(queryKeys.spaces("u1"))).toEqual([personal]);
  expect(client.getQueryData(queryKeys.transactions("home"))).toBeUndefined();
});

it.each([
  ["Configuración", <Configuration />],
  ["el menú", <AppBarMenu />],
])("pide confirmar el cierre de sesión con el diálogo compartido desde %s", async (_, content) => {
  mount(content);
  const openMenu = () => {
    const trigger = tree.root.findAllByType(PressableType)
      .find((node) => node.props.accessibilityLabel === "Opciones de la aplicación");
    if (trigger) act(() => trigger.props.onPress());
  };
  const dialog = () => tree.root.findAllByType(ConfirmDialog)
    .find((node) => node.props.title === "Cerrar sesión" && node.props.visible);

  // The dialog opens once the local state has been read.
  const requestLogout = async () => {
    openMenu();
    await act(async () => row("Cerrar sesión").props.onPress());
    if (Platform.OS === "ios" && content.type === AppBarMenu) {
      expect(dialog()).toBeUndefined();
      await act(async () => tree.root.findByType(BottomSheet).props.onDismiss());
    }
  };

  await requestLogout();
  expect(dialog()).toBeDefined();
  act(() => dialog()!.props.onCancel());
  expect(dialog()).toBeUndefined();
  expect(mockHandleLogout).not.toHaveBeenCalled();

  await requestLogout();
  await act(async () => dialog()!.props.onConfirm());
  expect(mockHandleLogout).toHaveBeenCalledTimes(1);
});

it.each([
  ["granted", "Activadas"],
  ["denied", "Desactivadas"],
  ["undetermined", "Sin activar"],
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
