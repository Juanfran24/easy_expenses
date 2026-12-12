import React from "react";
import renderer, { act } from "react-test-renderer";
import * as SplashScreen from "expo-splash-screen";
import { AccessibilityInfo, Animated } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { onAuthStateChanged, User } from "firebase/auth";
import { AuthProvider } from "../context/AuthContext/AuthProvider";
import { LaunchSplash } from "../components/LaunchSplash";
import RootLayout from "../layout";
import { AppGate } from "./index";

jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(true),
  hideAsync: jest.fn().mockResolvedValue(true),
}));
jest.mock("../database", () => ({ auth: {} }));
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn().mockResolvedValue(null),
}));
jest.mock("@react-navigation/native", () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("../layout", () => () => null);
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
