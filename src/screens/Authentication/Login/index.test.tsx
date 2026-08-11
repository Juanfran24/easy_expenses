// S-02.3 + U-02.1: Google/Apple ocultos hasta que funcionen (anexo §8.1),
// copy correcto del enlace de recuperación, aviso de correo sin verificar
// y error de red mapeado a un mensaje entendible.

import React from "react";
import { Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { FirebaseError } from "firebase/app";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import Login from "./index";

const mockNavigate = jest.fn();
jest.mock("@/src/navigation/auth/useAuthNavigation", () => ({
  useAuthNavigation: () => ({ navigate: mockNavigate }),
}));

const mockHandleLogin = jest.fn();
let mockAuthState: {
  unverifiedEmail: string | null;
  error: string | null;
} = { unverifiedEmail: null, error: null };

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    handleLogin: mockHandleLogin,
    ...mockAuthState,
  }),
}));

beforeEach(() => {
  mockNavigate.mockReset();
  mockHandleLogin.mockReset();
  mockAuthState = { unverifiedEmail: null, error: null };
});

describe("Login", () => {
  it("no muestra botones de Google ni Apple", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Login />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Ingresar con Google");
    expect(texts).not.toContain("Ingresar con Apple");
    act(() => tree.unmount());
  });

  it("usa el copy correcto para el enlace de recuperación y amplía su área táctil", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Login />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("¿Olvidaste tu contraseña?");
    expect(texts).not.toContain("¿Has olvidado la contraseña?");

    const link = tree.root
      .findAllByType(TouchableOpacity)
      .find((t) => t.props.hitSlop);
    expect(link?.props.hitSlop).toBeTruthy();

    act(() => {
      link!.props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("ResetPassword");
    act(() => tree.unmount());
  });

  it("muestra un aviso cuando hay un correo sin verificar", () => {
    mockAuthState = { unverifiedEmail: "a@a.com", error: null };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Login />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(
      texts.some(
        (c) => typeof c === "string" && c.includes("a@a.com")
      )
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("mapea un fallo de red a un mensaje de 'sin conexión', no al genérico", async () => {
    mockHandleLogin.mockRejectedValue(
      new FirebaseError("auth/network-request-failed", "Network Error")
    );
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Login />);
    });

    const [emailInput, passwordInput] = tree.root.findAllByType(AppTextInput);
    act(() => {
      emailInput.props.onChangeText("a@a.com");
      passwordInput.props.onChangeText("secret123");
    });

    const loginButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Iniciar sesión")!;

    await act(async () => {
      loginButton.props.onPress();
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Sin conexión. Verifica tu internet e inténtalo de nuevo");
    expect(texts).not.toContain("Error al iniciar sesión. Por favor, intente nuevamente");
    act(() => tree.unmount());
  });
});
