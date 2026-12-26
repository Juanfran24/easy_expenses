import * as config from "@/src/config/config";
import { ensurePrivacyPolicyAvailable, termsUrl } from "./notice";

const initialUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;

beforeEach(() => {
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = "https://example.test/privacidad";
});

afterEach(() => {
  if (initialUrl === undefined) delete process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
  else process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = initialUrl;
  jest.restoreAllMocks();
});

it.each([
  ["https://example.test/privacidad", "https://example.test/terminos"],
  ["https://example.test/privacidad/?v=1#datos", "https://example.test/terminos"],
  ["https://user:clave@example.test/privacidad", undefined],
  ["http://example.test/privacidad", undefined],
  ["http://127.0.0.1:5000/web/privacidad.html", undefined],
  ["", undefined],
])("deriva los términos de la política con las mismas validaciones (%s)", (policy, terms) => {
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = policy;
  expect(termsUrl()).toBe(terms);
});

it("con los emuladores abre la página local de los términos", () => {
  jest.replaceProperty(config, "USE_FIREBASE_EMULATOR", true as never);
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = "http://127.0.0.1:5000/web/privacidad.html";
  expect(termsUrl()).toBe("http://127.0.0.1:5000/web/terminos.html");
});

it("distingue una URL configurada de una política que devuelve 404", async () => {
  jest.spyOn(global, "fetch").mockResolvedValueOnce(new Response(null, { status: 404 }));
  await expect(ensurePrivacyPolicyAvailable()).rejects.toThrow("No pudimos abrir la política de privacidad. Revisa tu conexión e inténtalo de nuevo.");
});

it("permite continuar cuando la página de política responde", async () => {
  jest.spyOn(global, "fetch").mockResolvedValueOnce(new Response("<html>Política</html>", {
    headers: { "content-type": "text/html; charset=utf-8" },
  }));
  await expect(ensurePrivacyPolicyAvailable()).resolves.toBeUndefined();
});
