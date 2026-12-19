import { newHouseholdRequestId } from "../../data/firebase/householdFunctions";

const pending = new Map<string, { id: Promise<string>; finishing?: Promise<void> }>();
const storagePrefix = (uid: string) => `@easy-expenses/pending-household-bill/${encodeURIComponent(uid)}/`;
const storageKey = (uid: string, spaceId: string) => `${storagePrefix(uid)}${encodeURIComponent(spaceId)}`;

// Load the native adapter only when a household creation starts.
const storage = () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const adapter: typeof import("@react-native-async-storage/async-storage") = require("@react-native-async-storage/async-storage");
  return adapter.default;
};

export function getPendingHouseholdBillCreation(uid: string, spaceId: string) {
  const key = storageKey(uid, spaceId);
  const current = pending.get(key);
  if (current) return current.id;
  const readOrCreate = (async () => {
    const saved = await storage().getItem(key);
    if (saved) return saved;
    const id = newHouseholdRequestId();
    await storage().setItem(key, id);
    return id;
  })().catch((error: unknown) => {
    pending.delete(key);
    throw error;
  });
  pending.set(key, { id: readOrCreate });
  return readOrCreate;
}

export async function finishPendingHouseholdBillCreation(uid: string, spaceId: string, requestId: string) {
  const key = storageKey(uid, spaceId);
  const entry = pending.get(key);
  if (!entry || await entry.id !== requestId || pending.get(key) !== entry) return;
  entry.finishing ??= storage().removeItem(key).then(() => { pending.delete(key); }).finally(() => {
    entry.finishing = undefined;
  });
  await entry.finishing;
}

export async function clearPendingHouseholdBillCreations(uid: string) {
  const prefix = storagePrefix(uid);
  const entries = [...pending].filter(([key]) => key.startsWith(prefix));
  await Promise.allSettled(entries.flatMap(([, entry]) => [entry.id, entry.finishing]));
  const keys = (await storage().getAllKeys()).filter((key) => key.startsWith(prefix));
  if (keys.length) await storage().multiRemove(keys);
  for (const [key] of entries) pending.delete(key);
}
