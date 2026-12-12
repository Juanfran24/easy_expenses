import { ensurePrivacyPolicyAvailable } from "./notice";

const initialUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;

beforeEach(() => {
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = "https://example.test/privacidad";
});

afterEach(() => {
  if (initialUrl === undefined) delete process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
  else process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL = initialUrl;
  jest.restoreAllMocks();
});

it("distingue una URL configurada de una política que devuelve 404", async () => {
  jest.spyOn(global, "fetch").mockResolvedValueOnce(new Response(null, { status: 404 }));
  await expect(ensurePrivacyPolicyAvailable()).rejects.toThrow("No pudimos abrir la política de privacidad.");
});

it("permite continuar cuando la página de política responde", async () => {
  jest.spyOn(global, "fetch").mockResolvedValueOnce(new Response("<html>Política</html>", {
    headers: { "content-type": "text/html; charset=utf-8" },
  }));
  await expect(ensurePrivacyPolicyAvailable()).resolves.toBeUndefined();
});
