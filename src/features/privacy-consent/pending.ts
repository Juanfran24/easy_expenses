import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";

const unboundKey = "easy-expenses:privacy-consent:unbound";
const pendingKey = (uid: string) => `easy-expenses:privacy-consent:${uid}`;
const boundConsent = z.object({ version: z.string().nullable(), displayName: z.string().optional() });
export type PendingConsent = { version: string | null; displayName?: string };

export const beginPrivacyConsent = (version: string) => AsyncStorage.setItem(unboundKey, version);
export const clearUnboundConsent = () => AsyncStorage.removeItem(unboundKey);

export async function bindPrivacyConsent(uid: string, version: string, displayName?: string) {
  await AsyncStorage.setItem(pendingKey(uid), JSON.stringify({ version, displayName }));
  await clearUnboundConsent();
}

export async function readPendingConsent(uid: string, checkUnbound: boolean, isCurrent: () => boolean): Promise<PendingConsent | null> {
  const bound = await AsyncStorage.getItem(pendingKey(uid));
  if (bound !== null) return boundConsent.parse(JSON.parse(bound));
  if (checkUnbound && await AsyncStorage.getItem(unboundKey) !== null && isCurrent()) {
    // Recover the interrupted attempt, but ask this UID for a fresh authorization.
    await AsyncStorage.setItem(pendingKey(uid), JSON.stringify({ version: null }));
    if (isCurrent()) await clearUnboundConsent();
    return { version: null };
  }
  return null;
}

export const clearPendingConsent = (uid: string) => AsyncStorage.removeItem(pendingKey(uid));
