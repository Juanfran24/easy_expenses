// S-02.3 + U-02.1: Apple oculto hasta que funcione (anexo §8.1), copy
// correcto del enlace de recuperación, aviso de correo sin verificar y
// error de red mapeado a un mensaje entendible. Google se reincorpora en la
// sesión insertada de login con Google (prioridad de producto: facilita el
// registro de familiares y amigos) — deja de ocultarse y pasa a llamar a
// `handleGoogleLogin`.

import React from "react";
import { Linking, StyleSheet, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { FirebaseError } from "firebase/app";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import { AuthLink } from "../AuthShell";
import Login from "./index";
import { withAuthSafeArea } from "../authTestScreen";

jest.mock("../../../../assets/images/google_icon.svg", () => () => null);
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn() }));

const mockNavigate = jest.fn();
jest.mock("@/src/navigation/auth/useAuthNavigation", () => ({
  useAuthNavigation: () => ({ navigate: mockNavigate }),
}));

const mockHandleLogin = jest.fn();
const mockHandleGoogleLogin = jest.fn();
let mockAuthState: {
  unverifiedEmail: string | null;
  error: string | null;
} = { unverifiedEmail: null, error: null };

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    handleLogin: mockHandleLogin,
    handleGoogleLogin: mockHandleGoogleLogin,
    ...mockAuthState,
  }),
}));

beforeEach(() => {
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = "https://example.test/privacidad";
  mockNavigate.mockReset();
  mockHandleLogin.mockReset();
  mockHandleGoogleLogin.mockReset();
  mockAuthState = { unverifiedEmail: null, error: null };
});

describe("Login", () => {
  it("no muestra botón de Apple (sigue sin implementar)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Login />));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Ingresar con Apple");
    act(() => tree.unmount());
  });

  it("permite cancelar el aviso antes de abrir Google desde Inicio de sesión", async () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Login />));
    });

    const googleButton = tree.root
      .findAllByProps({ accessibilityLabel: "Continuar con Google" })
      .find((button) => typeof button.props.onPress === "function")!;
    expect(googleButton).toBeTruthy();

    await act(async () => { await googleButton.props.onPress(); });
    expect(mockHandleGoogleLogin).not.toHaveBeenCalled();
    const cancel = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Cancelar")!;
    act(() => cancel.props.onPress());
    expect(mockHandleGoogleLogin).not.toHaveBeenCalled();
    await act(async () => { await googleButton.props.onPress(); });
    const authorize = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Autorizar y continuar")!;
    await act(async () => { await authorize.props.onPress(); });
    expect(mockHandleGoogleLogin).toHaveBeenCalledWith(false, "v1");
    act(() => tree.unmount());
  });

  it("permite reabrir el enlace si el sistema no pudo mostrar la política", async () => {
    const openUrl = jest.spyOn(Linking, "openURL")
      .mockRejectedValueOnce(new Error("No hay navegador"))
      .mockResolvedValueOnce(undefined);
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(withAuthSafeArea(<Login />)); });
    const google = tree.root.findAllByProps({ accessibilityLabel: "Continuar con Google" })
      .find((node) => typeof node.props.onPress === "function")!;
    act(() => google.props.onPress());
    const link = tree.root.findAllByProps({ accessibilityRole: "link" })
      .find((node) => typeof node.props.onPress === "function")!;
    const authorize = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Autorizar y continuar")!;
    await act(async () => { await link.props.onPress(); });
    expect(authorize.props.disabled).toBe(true);
    expect(mockHandleGoogleLogin).not.toHaveBeenCalled();
    await act(async () => { await link.props.onPress(); });
    expect(openUrl).toHaveBeenLastCalledWith("https://example.test/privacidad");
    expect(authorize.props.disabled).toBe(false);
    act(() => tree.unmount());
    openUrl.mockRestore();
  });

  it("usa el copy correcto para el enlace de recuperación y amplía su área táctil", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Login />));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("¿Olvidaste tu contraseña?");
    expect(texts).not.toContain("¿Has olvidado la contraseña?");

    const link = tree.root
      .findAll((node) => node.props.accessibilityRole === "button"
        && typeof node.props.style === "function" && node.findAllByType(Text).some(({ props }) => props.children === "¿Olvidaste tu contraseña?"))[0];
    expect(StyleSheet.flatten(link.props.style({ pressed: false })).minHeight).toBeGreaterThanOrEqual(48);

    act(() => {
      link!.props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("ResetPassword", { email: "" });
    act(() => tree.unmount());
  });

  it.each([
    ["auth/too-many-requests", "Hiciste muchos intentos. Espera unos minutos o crea una contraseña nueva."],
    ["auth/user-disabled", "Esta cuenta está desactivada."],
    ["auth/email-not-verified", "Falta confirmar tu correo. Abre el enlace que te enviamos."],
  ])("explica %s al entrar con correo", async (code, message) => {
    mockHandleLogin.mockRejectedValueOnce(new FirebaseError(code, code));
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(withAuthSafeArea(<Login />)); });
    const [email, password] = tree.root.findAllByType(TextField);
    act(() => { email.props.onChangeText("a@a.com"); password.props.onChangeText("secreta"); });
    await act(async () => { await tree.root.findAllByType(AppButton).find((b) => b.props.title === "Iniciar sesión")!.props.onPress(); });
    expect(tree.root.findAllByType(Text).map((t) => t.props.children)).toContain(message);
    act(() => tree.unmount());
  });

  it("muestra un aviso cuando hay un correo sin verificar", () => {
    mockAuthState = { unverifiedEmail: "a@a.com", error: null };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Login />));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(
      texts.some(
        (c) => typeof c === "string" && c.includes("a@a.com")
      )
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("quita los espacios del correo al enviar y al pasar a recuperar la contraseña, no los de la contraseña", async () => {
    mockHandleLogin.mockResolvedValue(undefined);
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(withAuthSafeArea(<Login />)); });
    const [emailInput, passwordInput] = tree.root.findAllByType(TextField);
    const submit = () => act(async () => {
      tree.root.findAllByType(AppButton).find((b) => b.props.title === "Iniciar sesión")!.props.onPress();
    });
    act(() => { emailInput.props.onChangeText("  "); passwordInput.props.onChangeText(" secret 123 "); });
    await submit();
    expect(mockHandleLogin).not.toHaveBeenCalled();
    expect(tree.root.findAllByType(Text).map((t) => t.props.children)).toContain("Escribe tu correo y contraseña para continuar.");

    act(() => emailInput.props.onChangeText(" a@a.com "));
    await submit();
    expect(mockHandleLogin).toHaveBeenCalledWith("a@a.com", " secret 123 ");
    act(() => tree.root.findAllByType(AuthLink).find((link) => link.props.label === "¿Olvidaste tu contraseña?")!.props.onPress());
    expect(mockNavigate).toHaveBeenCalledWith("ResetPassword", { email: "a@a.com" });
    act(() => tree.unmount());
  });

  it("mapea un fallo de red a un mensaje de 'sin conexión', no al genérico", async () => {
    mockHandleLogin.mockRejectedValue(
      new FirebaseError("auth/network-request-failed", "Network Error")
    );
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Login />));
    });

    const [emailInput, passwordInput] = tree.root.findAllByType(TextField);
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
    expect(texts).toContain("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    expect(texts).not.toContain("Error al iniciar sesión. Por favor, intente nuevamente");
    act(() => tree.unmount());
  });
});
