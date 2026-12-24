// S-02.3 + U-02.1: Apple oculto hasta que funcione (anexo §8.1), requisitos
// de contraseña visibles antes del submit, y error de red mapeado a un
// mensaje entendible. Google se reincorpora en la sesión insertada de login
// con Google (prioridad de producto: facilita el registro de familiares y
// amigos) — deja de ocultarse y pasa a llamar a `handleGoogleLogin`.

import React from "react";
import { Linking, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { FirebaseError } from "firebase/app";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import Register from "./index";
import { withAuthSafeArea } from "../authTestScreen";

jest.mock("../../../../assets/images/google_icon.svg", () => () => null);

const mockNavigate = jest.fn();
const mockReset = jest.fn();
jest.mock("@react-navigation/native", () => ({
  usePreventRemove: jest.fn(),
  useNavigation: () => ({ navigate: mockNavigate, reset: mockReset }),
}));

const mockHandleRegister = jest.fn();
const mockHandleGoogleLogin = jest.fn();
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    handleRegister: mockHandleRegister,
    handleGoogleLogin: mockHandleGoogleLogin,
  }),
}));

beforeEach(() => {
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = "https://example.test/privacidad";
  mockNavigate.mockReset();
  mockReset.mockReset();
  mockHandleRegister.mockReset();
  mockHandleGoogleLogin.mockReset();
});

const fillForm = (tree: ReturnType<typeof renderer.create>) => {
  const [username, email, password, confirmPassword] =
    tree.root.findAllByType(TextField);
  act(() => {
    username.props.onChangeText("Juan");
    email.props.onChangeText("a@a.com");
    password.props.onChangeText("secret123");
    confirmPassword.props.onChangeText("secret123");
  });
};

describe("Register", () => {
  it("no muestra botón de Apple (sigue sin implementar)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Register />));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Ingresar con Apple");
    act(() => tree.unmount());
  });

  it("pide autorización antes de abrir Google desde Registro", async () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Register />));
    });

    const googleButton = tree.root
      .findAllByProps({ accessibilityLabel: "Continuar con Google" })
      .find((button) => typeof button.props.onPress === "function")!;
    expect(googleButton).toBeTruthy();

    await act(async () => { await googleButton.props.onPress(); });
    expect(mockHandleGoogleLogin).not.toHaveBeenCalled();
    const authorize = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Autorizar y continuar")!;
    await act(async () => { await authorize.props.onPress(); });
    expect(mockHandleGoogleLogin).toHaveBeenCalledWith(true, "v1");
    act(() => tree.unmount());
  });

  it("avisa de los Términos de uso en el formulario y en el diálogo de Google, sin frenar el registro si no abren", async () => {
    const openUrl = jest.spyOn(Linking, "openURL").mockRejectedValueOnce(new Error("No hay navegador")).mockResolvedValue(undefined);
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(withAuthSafeArea(<Register />)); });
    const terms = () => tree.root.findAllByProps({ accessibilityRole: "link", accessibilityLabel: "Al crear tu cuenta aceptas los Términos de uso" })
      .filter((node) => typeof node.props.onPress === "function" && typeof node.props.style === "function");
    const button = (title: string) => tree.root.findAllByType(AppButton).find((b) => b.props.title === title)!;
    expect(terms()).toHaveLength(1);
    act(() => tree.root.findAllByProps({ accessibilityRole: "checkbox" })
      .find((node) => typeof node.props.onPress === "function")!.props.onPress());
    await act(async () => { await terms()[0].props.onPress(); });
    expect(tree.root.findAllByType(Text).map((t) => t.props.children)).toContain("No pudimos abrir los Términos de uso.");
    expect(button("Crear cuenta").props.disabled).toBe(false);

    act(() => tree.root.findAllByProps({ accessibilityLabel: "Continuar con Google" })
      .find((node) => typeof node.props.onPress === "function")!.props.onPress());
    expect(terms()).toHaveLength(2);
    await act(async () => { await terms()[1].props.onPress(); });
    expect(openUrl).toHaveBeenLastCalledWith("https://example.test/terminos");
    expect(button("Autorizar y continuar").props.disabled).toBe(false);
    act(() => tree.unmount());
    openUrl.mockRestore();
  });

  it("quita los espacios del correo al enviar y al confirmar", async () => {
    mockHandleRegister.mockResolvedValue(undefined);
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(withAuthSafeArea(<Register />)); });
    fillForm(tree);
    act(() => tree.root.findAllByType(TextField)[1].props.onChangeText(" a@a.com "));
    act(() => tree.root.findAllByProps({ accessibilityRole: "checkbox" })
      .find((node) => typeof node.props.onPress === "function")!.props.onPress());
    await act(async () => {
      tree.root.findAllByType(AppButton).find((b) => b.props.title === "Crear cuenta")!.props.onPress();
    });

    expect(mockHandleRegister).toHaveBeenCalledWith("a@a.com", "secret123", "Juan", "v1");
    expect(tree.root.findAllByType(Text).map((t) => t.props.children)).toContain("a@a.com");
    act(() => tree.unmount());
  });

  it("muestra los requisitos de contraseña antes del submit", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Register />));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Al menos 6 caracteres. Puedes pegar una contraseña de tu gestor.");
    act(() => tree.unmount());
  });

  it("mapea un fallo de red a un mensaje de 'sin conexión'", async () => {
    mockHandleRegister.mockRejectedValue(
      new FirebaseError("auth/network-request-failed", "Network Error")
    );
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Register />));
    });
    fillForm(tree);

    const registerButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Crear cuenta")!;

    await act(async () => { await registerButton.props.onPress(); });
    expect(mockHandleRegister).not.toHaveBeenCalled();
    const checkbox = tree.root.findAllByProps({ accessibilityRole: "checkbox" })
      .find((node) => typeof node.props.onPress === "function")!;
    act(() => checkbox.props.onPress());
    await act(async () => {
      registerButton.props.onPress();
    });

    expect(mockHandleRegister).toHaveBeenCalledWith("a@a.com", "secret123", "Juan", "v1");
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    act(() => tree.unmount());
  });
});
