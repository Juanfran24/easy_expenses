// S-02.1 — reproduce el bug real de src/app/index.tsx: `App()` llamaba
// `useAuth()` por encima de `AppProvider`, así que solo veía el valor por
// defecto del contexto (`isLoading: false`) y nunca la sesión real — el
// splash se ocultaba en cuanto cargaban las fuentes, sin esperar a que la
// verificación de sesión resolviera. El fix mueve ese consumo a `AppGate`,
// montado como hijo de `AppProvider`; esta prueba lo verifica en aislado,
// sin la fachada completa de fuentes/navegación de `App()`.

import React from "react";
import renderer, { act } from "react-test-renderer";
import * as SplashScreen from "expo-splash-screen";
import { onAuthStateChanged, User } from "firebase/auth";
import { AuthProvider } from "../context/AuthContext/AuthProvider";
import { AppGate } from "./index";

jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(true),
  hideAsync: jest.fn().mockResolvedValue(true),
}));
jest.mock("../database", () => ({ auth: {} }));
jest.mock("../services/transactions", () => ({
  getUserTransactions: jest.fn().mockResolvedValue([]),
}));
jest.mock("../services/payments", () => ({
  getUserPayments: jest.fn().mockResolvedValue([]),
}));
jest.mock("../layout", () => () => null);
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
  it("no oculta el splash mientras la verificación de sesión real está en curso", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });
    const hideSpy = SplashScreen.hideAsync as jest.Mock;

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <AppGate />
        </AuthProvider>
      );
    });

    // La verificación de sesión aún no resolvió (no se invocó authCallback).
    expect(hideSpy).not.toHaveBeenCalled();

    await act(async () => {
      authCallback(null);
    });

    expect(hideSpy).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
