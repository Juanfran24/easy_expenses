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

jest.mock("@/src/navigation/auth/useAuthNavigation", () => ({
  useAuthNavigation: () => ({ navigate: jest.fn() }),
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
  mockContextError = null;
});

describe("ResetPassword", () => {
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
