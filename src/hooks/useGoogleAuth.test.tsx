import React from "react";
import renderer, { act } from "react-test-renderer";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { useGoogleAuth } from "./useGoogleAuth";

jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: { configure: jest.fn(), signOut: jest.fn(), hasPlayServices: jest.fn(), signIn: jest.fn() },
  isErrorWithCode: () => true,
  isSuccessResponse: () => true,
  statusCodes: { SIGN_IN_CANCELLED: "cancelled" },
}));
jest.mock("firebase/auth", () => ({}));
jest.mock("../database", () => ({ auth: {} }));

it.each([
  ["un fallo de Google", () => Promise.reject(new Error("DEVELOPER_ERROR"))],
  ["una respuesta sin sesión", () => Promise.resolve({ type: "success", data: { idToken: null } } as never)],
])("%s se explica sin mensajes técnicos", async (_case, signIn) => {
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.mocked(GoogleSignin.signIn).mockImplementationOnce(signIn);
  let google!: ReturnType<typeof useGoogleAuth>;
  const Probe = () => { google = useGoogleAuth(); return null; };
  let tree!: ReturnType<typeof renderer.create>;
  act(() => { tree = renderer.create(<Probe />); });
  await act(async () => { await google.handleGoogleAuth(); });
  expect(google.error).toBe("No pudimos entrar con Google. Revisa tu conexión e inténtalo de nuevo.");
  expect(consoleError).toHaveBeenCalled();
  act(() => tree.unmount());
  consoleError.mockRestore();
});

it("olvida la cuenta de Google, y un fallo del teléfono no llega a quien cierra sesión", async () => {
  let google!: ReturnType<typeof useGoogleAuth>;
  const Probe = () => { google = useGoogleAuth(); return null; };
  let tree!: ReturnType<typeof renderer.create>;
  act(() => { tree = renderer.create(<Probe />); });
  jest.mocked(GoogleSignin.signOut).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("Play Services"));
  await google.forgetGoogleAccount();
  await expect(google.forgetGoogleAccount()).resolves.toBeUndefined();
  expect(GoogleSignin.signOut).toHaveBeenCalledTimes(2);
  act(() => tree.unmount());
});
