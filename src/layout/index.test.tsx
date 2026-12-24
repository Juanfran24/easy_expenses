import React from "react";
import renderer, { act } from "react-test-renderer";
import { AccessibilityInfo, ActivityIndicator, Image, Platform, ScrollView, StyleSheet, Text, UIManager, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import LottieView from "lottie-react-native";
import { useAuth } from "../context/AuthContext/useAuth";
import { auth as firebaseAuth } from "../database";
import { useUserSpaces } from "../features/spaces";
import { AppButton } from "../components/AppButton";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { AccountDeletionScreen } from "../features/account-deletion/AccountDeletionScreen";
import { launchBrand } from "../components/LaunchSplash/brand";
import RootStack from "../navigation";
import AuthStack from "../navigation/auth";
import { BillReminderNotificationHost } from "../features/notifications/BillReminderNotificationHost";
import { WorkspaceHalo } from "./WorkspaceHalo";
import RootLayout from "./index";

jest.mock("../context/AuthContext/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("../database", () => ({ auth: { currentUser: null } }));
jest.mock("../features/account-deletion/device", () => ({ resumeAcceptedDeletions: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../features/account-deletion/AccountDeletionScreen", () => ({
  AccountDeletionScreen: jest.fn(() => null),
}));
jest.mock("react", () => ({
  ...jest.requireActual("react"),
  lazy: () => jest.requireMock("../features/account-deletion/AccountDeletionScreen").AccountDeletionScreen,
}));
jest.mock("../features/spaces", () => ({ useUserSpaces: jest.fn() }));
// Covered by their own tests; here they would need the full spaces module.
jest.mock("../features/bank-alerts/BankAlertNotificationHost", () => ({ BankAlertNotificationHost: () => null }));
jest.mock("../features/notifications/BillReminderNotificationHost", () => ({ BillReminderNotificationHost: () => null }));
// What the sign-out dialog reads on Android.
jest.mock("../features/bank-alerts/detection/settings", () => ({ readDetection: jest.fn().mockResolvedValue(null) }));
jest.mock("../features/bank-alerts/drafts/draftStore", () => ({ readPendingDraftIds: jest.fn().mockResolvedValue(["draft-1"]) }));
jest.mock("../features/spaces/hooks/useActiveHouseholdAccess", () => ({
  useActiveHouseholdAccess: () => ({ blocked: false, navigationRevision: 0 }),
}));
jest.mock("../navigation", () => () => null);
jest.mock("../navigation/auth", () => () => null);
jest.mock("lottie-react-native", () => ({ __esModule: true, default: () => null }));
jest.mock("../store", () => ({
  useStore: (select: (state: { activeSpaceId: string }) => unknown) =>
    select({ activeSpaceId: "personal" }),
}));

const auth = useAuth as jest.Mock;
const firebaseSession = firebaseAuth as { currentUser: { uid: string } | null };
const spaces = useUserSpaces as jest.Mock;
const user = { uid: "verified" };
const handleLogout = jest.fn();
const renderLayout = (introVisible = false) => (
  <SafeAreaInsetsContext.Provider value={{ top: 36, bottom: 22, left: 0, right: 0 }}>
    <RootLayout introVisible={introVisible} />
  </SafeAreaInsetsContext.Provider>
);

let tree: renderer.ReactTestRenderer;
const refresh = (introVisible = false) => act(() => tree.update(renderLayout(introVisible)));
const shell = () => tree.root.findAllByType(RootStack);
const retry = () => tree.root.findAllByType(AppButton).find((node) => node.props.title === "Reintentar");
const isLogout = (node: renderer.ReactTestInstance) =>
  node.props.accessibilityLabel === "Cerrar sesión" && typeof node.props.onPress === "function";
const logout = () => tree.root.find(isLogout);
const logoutDialog = () => tree.root.findByType(ConfirmDialog).props;
const confirmLogout = async () => {
  await act(async () => logout().props.onPress());
  expect(logoutDialog().visible).toBe(true);
  await act(async () => logoutDialog().onConfirm());
  expect(logoutDialog().visible).toBe(false);
};
const message = () => tree.root.findAllByType(Text).find((node) => node.props.accessibilityLiveRegion)!;
const views = () => tree.root.findAllByType(View);
const scene = () => views().find((node) => StyleSheet.flatten(node.props.style)?.backgroundColor === launchBrand.background)!;
const viewport = () => tree.root.findByType(ScrollView);
const measure = (sceneHeight: number, viewportHeight: number) => act(() => {
  scene().props.onLayout({ nativeEvent: { layout: { height: sceneHeight } } });
  viewport().props.onLayout({ nativeEvent: { layout: { height: viewportHeight } } });
});

beforeEach(() => {
  jest.clearAllMocks();
  firebaseSession.currentUser = null;
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockReturnValue(new Promise<boolean>(() => {}));
});

afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.restoreAllMocks();
});

it("escucha los recordatorios de pago desde antes de abrir el espacio", () => {
  auth.mockReturnValue({ user, workspaceStatus: "loading", handleLogout });
  act(() => { tree = renderer.create(renderLayout()); });
  expect(shell()).toHaveLength(0);
  expect(tree.root.findAllByType(BillReminderNotificationHost)).toHaveLength(1);
});

it("permite solicitar el borrado de la cuenta pendiente sin abrir su espacio", async () => {
  const pending = { uid: "pending-consent" };
  firebaseSession.currentUser = pending;
  const privacyConsent = { user: pending, needsAuthorization: false, busy: false, retry: jest.fn() };
  auth.mockReturnValue({ user: null, privacyConsent, handleLogout });
  act(() => { tree = renderer.create(renderLayout()); });
  const deletionButton = () => tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Eliminar cuenta");
  expect(deletionButton()).toBeDefined();
  await act(async () => deletionButton()?.props.onPress());
  const dialog = tree.root.findByType(AccountDeletionScreen);
  expect(dialog.props).toMatchObject({ mode: "request", user: pending });
  expect(shell()).toHaveLength(0);
  expect(privacyConsent.retry).not.toHaveBeenCalled();
  act(() => dialog.props.onClose());
  expect(tree.root.findAllByType(AccountDeletionScreen)).toHaveLength(0);
  expect(deletionButton()).toBeDefined();

  auth.mockReturnValue({ user: null, privacyConsent: { ...privacyConsent, busy: true }, handleLogout });
  refresh();
  expect(deletionButton()?.props.disabled).toBe(true);
});

it("descarta un diálogo de recuperación si la sesión cambia de identidad", async () => {
  const pending = { uid: "pending-consent" };
  firebaseSession.currentUser = pending;
  auth.mockReturnValue({ user: null, privacyConsent: { user: pending, busy: false }, handleLogout });
  act(() => { tree = renderer.create(renderLayout()); });
  const deletionButton = tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Eliminar cuenta");
  await act(async () => deletionButton?.props.onPress());
  expect(tree.root.findByType(AccountDeletionScreen).props.user).toBe(pending);

  firebaseSession.currentUser = user;
  auth.mockReturnValue({ user, workspaceStatus: "loading", handleLogout });
  refresh();
  expect(tree.root.findAllByType(AccountDeletionScreen)).toHaveLength(0);
});

it("conserva visible el comprobante al cerrarse la sesión después de aceptar", async () => {
  const pending = { uid: "pending-consent" };
  firebaseSession.currentUser = pending;
  auth.mockReturnValue({ user: null, privacyConsent: { user: pending, busy: false }, handleLogout });
  act(() => { tree = renderer.create(renderLayout()); });
  const button = tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Eliminar cuenta");
  await act(async () => button?.props.onPress());
  const dialog = tree.root.findByType(AccountDeletionScreen);
  act(() => dialog.props.onAccepted());
  firebaseSession.currentUser = null;
  auth.mockReturnValue({ user: null });
  refresh();
  expect(tree.root.findByType(AccountDeletionScreen).props.user).toBe(pending);
});

it("muestra las dos esperas y abre el shell al confirmar el espacio, sin esperar al halo", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  auth.mockReturnValue({ user: null, unverifiedEmail: "test@example.test" });
  act(() => { tree = renderer.create(renderLayout()); });
  expect(tree.root.findByType(AuthStack).props.initialRouteName).toBe("Login");
  expect(tree.root.findAllByType(WorkspaceHalo)).toHaveLength(0);

  auth.mockReturnValue({ user, workspaceStatus: "loading", handleLogout });
  refresh();
  expect(shell()).toHaveLength(0);
  expect(spaces).not.toHaveBeenCalled();
  expect(message().props.children).toBe("Preparando tu espacio…");
  expect(message().props.accessibilityLiveRegion).toBe("polite");
  expect(retry()).toBeUndefined();
  expect(tree.root.findAllByType(WorkspaceHalo)).toHaveLength(1);
  expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
  await confirmLogout();

  auth.mockReturnValue({ user, workspaceStatus: "ready", handleLogout });
  spaces.mockReturnValue({ isFetching: true });
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
  jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(true);
  await act(async () => tree.update(renderLayout()));
  expect(shell()).toHaveLength(0);
  expect(message().props.children).toBe("Cargando tu espacio…");
  expect(tree.root.findAllByType(WorkspaceHalo)).toHaveLength(1);
  expect(tree.root.findByType(LottieView).props.onAnimationFinish).toBeUndefined();
  await confirmLogout();
  expect(handleLogout).toHaveBeenCalledTimes(2);

  spaces.mockReturnValue({ data: [{ space: { id: "personal" } }], isFetching: true });
  refresh();
  expect(shell()).toHaveLength(1);
  expect(tree.root.findAllByType(WorkspaceHalo)).toHaveLength(0);
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
  expect(announce).not.toHaveBeenCalled();
});

it.each([
  ["error", "No pudimos preparar tu espacio. Revisa tu conexión e inténtalo de nuevo."],
  ["legacy", "Esta cuenta es de una versión anterior de la app. Cierra sesión y crea una cuenta nueva con otro correo."],
])("conserva el aviso y los callbacks de bootstrap (%s) con el logo estático", async (workspaceStatus, copy) => {
  const retryWorkspace = jest.fn();
  const nativeCheck = jest.spyOn(UIManager, "hasViewManagerConfig");
  auth.mockReturnValue({ user, workspaceStatus, retryWorkspace, handleLogout });
  act(() => { tree = renderer.create(renderLayout()); });
  expect(message().props).toMatchObject({ children: copy, accessibilityRole: "alert" });
  expect(tree.root.findByType(Image).props.source).toBe(launchBrand.mark);
  expect(tree.root.findAllByType(WorkspaceHalo)).toHaveLength(0);
  expect(nativeCheck).not.toHaveBeenCalled();
  expect(shell()).toHaveLength(0);
  expect(spaces).not.toHaveBeenCalled();
  expect(retry()?.props.variant).toBe("primary");
  act(() => retry()?.props.onPress());
  await confirmLogout();
  expect(retryWorkspace).toHaveBeenCalledTimes(1);
  expect(handleLogout).toHaveBeenCalledTimes(1);
});

it.each(["preparación del espacio", "autorización pendiente"])("en %s, «Cerrar sesión» avisa de lo que se pierde antes de salir", async (screen) => {
  jest.replaceProperty(Platform, "OS", "android");
  auth.mockReturnValue(screen === "autorización pendiente"
    ? { user: null, privacyConsent: { user, busy: false }, handleLogout }
    : { user, workspaceStatus: "error", handleLogout });
  act(() => { tree = renderer.create(renderLayout()); });
  const button = tree.root.findAll(({ props }) =>
    (props.title === "Cerrar sesión" || props.accessibilityLabel === "Cerrar sesión") && typeof props.onPress === "function")[0];
  await act(async () => button.props.onPress());
  expect(handleLogout).not.toHaveBeenCalled();
  expect(logoutDialog()).toMatchObject({
    visible: true,
    message: expect.stringContaining("se borrarán las alertas pendientes en Por revisar y se apagará la detección de movimientos"),
  });
  act(() => logoutDialog().onCancel());
  expect(handleLogout).not.toHaveBeenCalled();
  await act(async () => button.props.onPress());
  await act(async () => logoutDialog().onConfirm());
  expect(handleLogout).toHaveBeenCalledTimes(1);
});

it("reintenta la consulta propia, sin abrir el shell con un espacio ajeno", () => {
  const retryWorkspace = jest.fn();
  const refetch = jest.fn();
  auth.mockReturnValue({ user, workspaceStatus: "ready", retryWorkspace, handleLogout });
  spaces.mockReturnValue({ data: [{ space: { id: "other" } }], isFetching: false, refetch });
  act(() => { tree = renderer.create(renderLayout()); });
  expect(shell()).toHaveLength(0);
  expect(message().props.children).toBe("No pudimos abrir tu espacio. Revisa tu conexión e inténtalo de nuevo.");
  expect(tree.root.findAllByType(WorkspaceHalo)).toHaveLength(0);
  act(() => retry()?.props.onPress());
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(retryWorkspace).not.toHaveBeenCalled();

  spaces.mockReturnValue({ isFetching: true });
  refresh();
  expect(message().props.children).toBe("Cargando tu espacio…");
});

it("mantiene el centro normal y ajusta el logo al viewport corto sin desplazar el footer", () => {
  auth.mockReturnValue({ user, workspaceStatus: "error", handleLogout, retryWorkspace: jest.fn() });
  act(() => { tree = renderer.create(renderLayout()); });
  const gradient = tree.root.findByType(LinearGradient);
  expect(gradient.props.colors).toBe(launchBrand.gradient);
  expect(gradient.props.locations).toBe(launchBrand.locations);

  const band = () => views().map((node) => StyleSheet.flatten(node.props.style))
    .find((style) => style?.minHeight != null && style.justifyContent === "flex-end");
  measure(600, 532);
  expect(band()).toMatchObject({ minHeight: 372, paddingTop: 48, alignItems: "center" });
  measure(250, 182);
  expect(band()).toMatchObject({ minHeight: 182, paddingTop: 38 });
  // Si físicamente no cabe, no se deforma; queda en el contenido desplazable.
  measure(250, 160);
  expect(band()).toMatchObject({ minHeight: 180, paddingTop: 36 });
  const mark = views().find((node) => node.props.importantForAccessibility === "no-hide-descendants");
  expect(mark?.props).toMatchObject({ accessibilityElementsHidden: true, accessible: false, pointerEvents: "none" });
  expect(tree.root.findByType(Image).props.style).toMatchObject({ width: 144, height: 144 });

  expect(viewport().props.contentInsetAdjustmentBehavior).toBe("never");
  expect(viewport().findAll(isLogout)).toHaveLength(0);
  expect(viewport().findAllByType(AppButton)).toHaveLength(0);
  expect(tree.root.findAllByType(AppButton).map(({ props }) => props.title))
    .toEqual(["Reintentar", "Eliminar cuenta"]);
  expect(message().props.allowFontScaling).not.toBe(false);
  expect(message().props.numberOfLines).toBeUndefined();
  expect(logout().props.accessibilityRole).toBe("button");
  expect(StyleSheet.flatten(logout().props.style({ pressed: false }))).toMatchObject({ minHeight: 48, minWidth: 48 });
});

it("anuncia en iOS solo el mensaje visible tras la intro, no por renders ni cambios de layout", () => {
  jest.replaceProperty(Platform, "OS", "ios");
  const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  auth.mockReturnValue({ user, workspaceStatus: "loading", handleLogout });
  act(() => { tree = renderer.create(renderLayout(true)); });
  expect(scene().props.accessibilityElementsHidden).toBe(true);
  auth.mockReturnValue({ user, workspaceStatus: "ready", handleLogout });
  spaces.mockReturnValue({ isFetching: true });
  refresh(true);
  expect(announce).not.toHaveBeenCalled();

  refresh();
  expect(scene().props.accessibilityElementsHidden).toBe(false);
  expect(announce).toHaveBeenCalledTimes(1);
  expect(announce).toHaveBeenLastCalledWith("Cargando tu espacio…");
  measure(250, 182);
  refresh();
  expect(announce).toHaveBeenCalledTimes(1);

  spaces.mockReturnValue({ data: [], isFetching: false, refetch: jest.fn() });
  refresh();
  expect(announce).toHaveBeenCalledTimes(2);
  expect(announce).toHaveBeenLastCalledWith("No pudimos abrir tu espacio. Revisa tu conexión e inténtalo de nuevo.");
});
