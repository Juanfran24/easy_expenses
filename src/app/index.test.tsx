import React from "react";
import renderer, { act } from "react-test-renderer";
import * as SplashScreen from "expo-splash-screen";
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { AuthProvider } from "../context/AuthContext/AuthProvider";
import { AppButton } from "../components/AppButton";
import { LaunchSplash } from "../components/LaunchSplash";
import RootLayout from "../layout";
import { darkTheme } from "../shared/theme/semantic";
import App, { AppGate } from "./index";

jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(true),
  hideAsync: jest.fn().mockResolvedValue(true),
}));
jest.mock("../database", () => ({ auth: {} }));
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn().mockResolvedValue(null),
}));
const mockRootState = jest.fn();
const mockContainer: { onStateChange?: () => void } = {};
jest.mock("@react-navigation/native", () => ({
  NavigationContainer: ({ children, onStateChange }: { children: React.ReactNode; onStateChange: () => void }) => {
    mockContainer.onStateChange = onStateChange;
    return children;
  },
  useNavigationContainerRef: () => ({ getRootState: mockRootState }),
}));
// Its root view calls a native module that does not exist under Jest.
jest.mock("react-native-gesture-handler", () => ({
  GestureHandlerRootView: ({ children }: { children: React.ReactNode }) => children,
}));
// The real provider draws nothing until the native side measures the screen.
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 32, right: 0, bottom: 20, left: 0 } };
  return {
    ...actual,
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => (
      <actual.SafeAreaProvider initialMetrics={metrics}>{children}</actual.SafeAreaProvider>
    ),
  };
});
let mockFailing: "layout" | "providers" | null = null;
jest.mock("../layout", () => () => {
  if (mockFailing === "layout") throw new Error("fallo");
  return null;
});
jest.mock("../context", () => ({
  AppProvider: ({ children }: { children: React.ReactNode }) => {
    if (mockFailing === "providers") throw new Error("fallo");
    const { AuthProvider: Provider } = jest.requireActual("../context/AuthContext/AuthProvider");
    return <Provider>{children}</Provider>;
  },
}));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));
jest.mock("../data/firebase/repositories/spacesRepository", () => ({ ensurePersonalSpace: jest.fn() }));
jest.mock("../data/firebase/repositories/accountsRepository", () => ({ ensureUnassignedAccount: jest.fn() }));
jest.mock("../data/firebase/repositories/cutoverFlagsRepository", () => ({ getCutoverFlagFromServer: jest.fn() }));
jest.mock("../features/recurrence/materializeSpaceRecurrences", () => ({ materializeSpaceRecurrences: jest.fn() }));
jest.mock("../features/notifications/reconcileSpaceBillNotifications", () => ({ reconcileSpaceBillNotifications: jest.fn() }));
jest.mock("../features/notifications/notificationSetup", () => ({
  configureNotificationHandler: jest.fn(),
}));
// S-INS.2: el hook real llama a GoogleSignin.configure()/signIn(), que
// dependen del módulo nativo de Google Play Services — no disponible bajo
// Jest y ajeno a estas pruebas de ciclo de vida de sesión. Se mockea el
// hook completo para no arrastrar esa dependencia.
jest.mock("../hooks/useGoogleAuth", () => ({
  useGoogleAuth: () => ({
    handleGoogleAuth: jest.fn(),
    userCredential: null,
    error: null,
    request: null,
  }),
}));
jest.mock("firebase/auth", () => ({
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn().mockResolvedValue(undefined),
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  fetchSignInMethodsForEmail: jest.fn(),
  sendEmailVerification: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  updatePassword: jest.fn(),
}));

const mockedOnAuthStateChanged = onAuthStateChanged as jest.Mock;

describe("AppGate", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("pinta la zona de gestos como la barra solo mientras se ven las pestañas", async () => {
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => { (cb as (user: User | null) => void)(null); return jest.fn(); });
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(
        <SafeAreaInsetsContext.Provider value={{ top: 32, right: 0, bottom: 20, left: 0 }}>
          <AuthProvider><AppGate /></AuthProvider>
        </SafeAreaInsetsContext.Provider>,
      );
    });
    const strip = () => tree.root.findAllByType(View).filter(({ props }) => StyleSheet.flatten(props.style)?.bottom === -20);
    const go = (name: string) => {
      mockRootState.mockReturnValue({ index: 1, routes: [{ name: "Otra" }, { name }] });
      act(() => mockContainer.onStateChange?.());
    };
    expect(strip()).toHaveLength(0);
    go("Home");
    expect(StyleSheet.flatten(strip()[0].props.style)).toMatchObject({ height: 20, backgroundColor: darkTheme.colors.surfaceCard });
    go("Configuration");
    expect(strip()).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("entrega al intro tras su layout y monta la navegación al resolver la sesión, sin esperar el final del intro", async () => {
    let authCallback!: (user: User | null) => void;
    const unsubscribe = jest.fn();
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return unsubscribe;
    });
    const hideSpy = SplashScreen.hideAsync as jest.Mock;
    hideSpy.mockClear();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(
        <SafeAreaInsetsContext.Provider value={{ top: 32, right: 0, bottom: 20, left: 0 }}>
          <AuthProvider>
            <AppGate />
          </AuthProvider>
        </SafeAreaInsetsContext.Provider>,
      );
    });

    expect(hideSpy).not.toHaveBeenCalled();
    expect(tree.root.findAllByType(RootLayout)).toHaveLength(0);
    expect(tree.root.findByType(LaunchSplash).props.ready).toBe(false);
    const intro = tree.root.findAllByType(Animated.View).find((node) => node.props.onLayout)!;
    act(() => {
      intro.props.onLayout();
      intro.props.onLayout();
    });
    expect(hideSpy).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType(RootLayout)).toHaveLength(0);

    await act(async () => {
      authCallback(null);
    });

    expect(hideSpy).toHaveBeenCalledTimes(1);
    expect(tree.root.findByType(LaunchSplash).props.ready).toBe(true);
    const layout = tree.root.findByType(RootLayout);
    expect(layout.props.introVisible).toBe(true);
    act(() => tree.root.findByType(LaunchSplash).props.onFinished());
    expect(tree.root.findAllByType(LaunchSplash)).toHaveLength(0);
    expect(tree.root.findByType(RootLayout)).toBe(layout);
    expect(layout.props.introVisible).toBe(false);
    act(() => tree.unmount());
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});

it.each(["layout", "providers"] as const)("un fallo en la raíz (%s) se recupera sin cerrar la sesión ni dejar tapada la pantalla", async (origin) => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  jest.mocked(SplashScreen.hideAsync).mockClear();
  mockedOnAuthStateChanged.mockImplementation((_auth, listener) => {
    listener(null);
    return jest.fn();
  });
  mockFailing = origin;
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<App />); });
  const texts = () => tree.root.findAllByType(Text).map((node) => node.props.children);
  expect(texts()).toContain("Algo salió mal");
  // Above the providers there is no intro to take over from the native splash.
  if (origin === "providers") expect(SplashScreen.hideAsync).toHaveBeenCalled();
  mockFailing = null;
  await act(async () => tree.root.findByType(AppButton).props.onPress());
  expect(texts()).not.toContain("Algo salió mal");
  expect(tree.root.findAllByType(RootLayout)).toHaveLength(1);
  expect(signOut).not.toHaveBeenCalled();
  act(() => tree.unmount());
});
