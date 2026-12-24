import React from "react";
import renderer, { act } from "react-test-renderer";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { useGoogleAuth } from "./useGoogleAuth";

jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: { configure: jest.fn(), signOut: jest.fn() },
}));
jest.mock("firebase/auth", () => ({}));
jest.mock("../database", () => ({ auth: {} }));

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
