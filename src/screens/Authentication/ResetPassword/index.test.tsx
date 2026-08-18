// S-02.3: antes de esta sesión, ResetPassword nunca leía `error` del
// AuthContext, así que un fallo real de Firebase (correo inexistente,
// formato inválido, sin conexión) quedaba completamente invisible para el
// usuario — ni el mensaje mapeado del provider ni ningún genérico.

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import ResetPassword from "./index";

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
      tree = renderer.create(<ResetPassword />);
    });

    const backButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Volver a iniciar sesión")!;
    expect(backButton).toBeTruthy();

    act(() => {
      backButton.props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("Login");
    act(() => tree.unmount());
  });

  it("muestra el error mapeado del contexto cuando el envío falla", async () => {
    mockContextError = "No existe una cuenta con este correo electrónico";
    mockHandleResetPassword.mockRejectedValue(
      new Error("auth/user-not-found")
    );

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<ResetPassword />);
    });

    const emailInput = tree.root.findByType(AppTextInput);
    act(() => {
      emailInput.props.onChangeText("nadie@a.com");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Enviar a correo")!;

    await act(async () => {
      submit.props.onPress();
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("No existe una cuenta con este correo electrónico");
    act(() => tree.unmount());
  });
});
