import { USE_FIREBASE_EMULATOR } from "@/src/config/config";

export const privacyNoticeVersion = "v1";
export const privacyPolicyUnavailable = "No pudimos abrir la política de privacidad. Revisa tu conexión e inténtalo de nuevo.";

export function privacyPolicyUrl() {
  const value = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.username || url.password) return undefined;
    if (url.protocol === "https:" || (USE_FIREBASE_EMULATOR && url.protocol === "http:" && url.hostname === "127.0.0.1")) return url.href;
  } catch {
    return undefined;
  }
  return undefined;
}

/** The terms are published next to the policy, so they need no variable of their own. */
export function termsUrl() {
  const policy = privacyPolicyUrl();
  if (!policy) return undefined;
  // Hosting serves clean addresses; the local pages keep their extension.
  return new URL(new URL(policy).pathname.endsWith(".html") ? "terminos.html" : "/terminos", policy).href;
}

export async function ensurePrivacyPolicyAvailable() {
  const url = privacyPolicyUrl();
  if (!url) throw new Error(privacyPolicyUnavailable);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetch(url, { method: "HEAD", signal: controller.signal });
    if (response.ok && response.headers.get("content-type")?.includes("text/html")) return;
  } catch {
    // Present the same recoverable message for an unreachable or invalid page.
  } finally {
    clearTimeout(timeout);
  }
  throw new Error(privacyPolicyUnavailable);
}
