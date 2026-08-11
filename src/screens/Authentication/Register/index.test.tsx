// S-02.3 + U-02.1: Google/Apple ocultos hasta que funcionen (anexo §8.1),
// requisitos de contraseña visibles antes del submit, y error de red
// mapeado a un mensaje entendible.

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { FirebaseError } from "firebase/app";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import Register from "./index";

const mockNavigate = jest.fn();
const mockReset = jest.fn();
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, reset: mockReset }),
}));

const mockHandleRegister = jest.fn();
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ handleRegister: mockHandleRegister }),
}));

beforeEach(() => {
  mockNavigate.mockReset();
  mockReset.mockReset();
  mockHandleRegister.mockReset();
});

const fillForm = (tree: ReturnType<typeof renderer.create>) => {
  const [username, email, password, confirmPassword] =
    tree.root.findAllByType(AppTextInput);
  act(() => {
    username.props.onChangeText("Juan");
    email.props.onChangeText("a@a.com");
    password.props.onChangeText("secret123");
    confirmPassword.props.onChangeText("secret123");
  });
};

describe("Register", () => {
  it("no muestra botones de Google ni Apple", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Register />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Ingresar con Google");
    expect(texts).not.toContain("Ingresar con Apple");
    act(() => tree.unmount());
  });

  it("muestra los requisitos de contraseña antes del submit", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Register />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Debe tener al menos 6 caracteres");
    act(() => tree.unmount());
  });

  it("mapea un fallo de red a un mensaje de 'sin conexión'", async () => {
    mockHandleRegister.mockRejectedValue(
      new FirebaseError("auth/network-request-failed", "Network Error")
    );
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Register />);
    });
    fillForm(tree);

    const registerButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Registrarse")!;

    await act(async () => {
      registerButton.props.onPress();
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Sin conexión. Verifica tu internet e inténtalo de nuevo");
    act(() => tree.unmount());
  });
});
