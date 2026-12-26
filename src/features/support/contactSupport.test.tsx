import { Linking, Platform } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { contactSupport, supportEmail } from "./contactSupport";

jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { version: "1.2.3" } } }));

let openURL: jest.SpyInstance;

beforeEach(() => {
  jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(Platform, "constants", "get").mockReturnValue({ ...Platform.constants, Release: "16" } as never);
  openURL = jest.spyOn(Linking, "openURL").mockClear().mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

it.each([
  ["help", "Ayuda con Platario"],
  ["report", "Reportar un problema en Platario"],
] as const)("abre un correo a soporte que solo lleva las versiones (%s)", async (reason, subject) => {
  await contactSupport(reason);
  const url = new URL(openURL.mock.calls[0][0]);
  expect(url.protocol).toBe("mailto:");
  expect(url.pathname).toBe(supportEmail);
  expect([...url.searchParams.keys()]).toEqual(["subject", "body"]);
  expect(url.searchParams.get("subject")).toBe(subject);
  expect(url.searchParams.get("body")!.trim().split("\r\n")).toEqual(["Platario 1.2.3", "Android 16"]);
  // Mail apps show «+» as is, so spaces must travel as %20.
  expect(openURL.mock.calls[0][0]).not.toContain("+");
});

it("muestra la dirección si el teléfono no tiene app de correo", async () => {
  openURL.mockRejectedValueOnce(new Error("No Activity found"));
  const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined);
  await contactSupport("help");
  expect(alert).toHaveBeenCalledWith(expect.any(String), expect.stringContaining(supportEmail));
});
