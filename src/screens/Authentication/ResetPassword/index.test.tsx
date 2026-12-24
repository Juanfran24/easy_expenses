// S-02.3: antes de esta sesión, ResetPassword nunca leía `error` del
// AuthContext, así que un fallo real de Firebase (correo inexistente,
// formato inválido, sin conexión) quedaba completamente invisible para el
// usuario — ni el mensaje mapeado del provider ni ningún genérico.

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import { AuthLink } from "../AuthShell";
import ResetPassword from "./index";
import { withAuthSafeArea } from "../authTestScreen";

jest.mock("@react-navigation/native", () => ({ useRoute: () => ({ params: undefined }), usePreventRemove: jest.fn() }));

const mockNavigate = jest.fn();
jest.mock("@/src/navigation/auth/useAuthNavigation", () => ({
  useAuthNavigation: () => ({ navigate: mockNavigate }),
}));

const mockHandleResetPassword = jest.fn();
let mockContextError: string | null = null;
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    handleResetPassword: mockHandleResetPassword,
    get error() {
      return mockContextError;
    },
  }),
}));

beforeEach(() => {
  mockHandleResetPassword.mockReset();
  mockNavigate.mockReset();
  mockContextError = null;
});

describe("ResetPassword", () => {
  // S-09.4 (hallazgo en vivo durante la prueba en emulador de PR-09): las
  // 4 pantallas del stack de auth tienen `headerShown: false` (sin header
  // nativo ni botón atrás) — Landing/Login/Register ya se cubrían entre sí
  // con un enlace explícito de vuelta ("Ya tengo cuenta"/"Registrarse"),
  // pero ResetPassword no tenía ninguno: quien tocaba "¿Olvidaste tu
  // contraseña?" sin querer completar el flujo quedaba sin ninguna forma
  // de volver a Login dentro de la app.
  it("ofrece 'Volver a iniciar sesión' para quien llegó aquí sin querer completar el flujo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<ResetPassword />));
    });

    const backButton = tree.root
      .findAllByType(AuthLink)
      .find((b) => b.props.label === "Volver a iniciar sesión")!;
    expect(backButton).toBeTruthy();

    act(() => {
      backButton.props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("Login");
    act(() => tree.unmount());
  });

  it("quita los espacios del correo al validar, al enviar y al confirmar", async () => {
    mockHandleResetPassword.mockResolvedValue(undefined);
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(withAuthSafeArea(<ResetPassword />)); });
    const texts = () => tree.root.findAllByType(Text).map((t) => t.props.children);
    const submit = () => act(async () => {
      tree.root.findAllByType(AppButton).find((b) => b.props.title === "Enviar enlace de recuperación")!.props.onPress();
    });
    const emailInput = tree.root.findByType(TextField);
    act(() => emailInput.props.onChangeText("  "));
    await submit();
    expect(mockHandleResetPassword).not.toHaveBeenCalled();
    expect(texts()).toContain("Escribe el correo de tu cuenta.");

    act(() => emailInput.props.onChangeText(" a@a.com "));
    await submit();
    expect(mockHandleResetPassword).toHaveBeenCalledWith("a@a.com");
    expect(texts()).toContain("a@a.com");
    act(() => tree.unmount());
  });

  it("muestra el error mapeado del contexto cuando el envío falla", async () => {
    mockContextError = "No existe una cuenta con este correo electrónico";
    mockHandleResetPassword.mockRejectedValue(
      new Error("auth/user-not-found")
    );

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<ResetPassword />));
    });

    const emailInput = tree.root.findByType(TextField);
    act(() => {
      emailInput.props.onChangeText("nadie@a.com");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Enviar enlace de recuperación")!;

    await act(async () => {
      submit.props.onPress();
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("No existe una cuenta con este correo electrónico");
    act(() => tree.unmount());
  });
});
