import * as SecureStore from "expo-secure-store";

import type { BankAlertDraft } from "../parseBankAlert";
import { crossChannelSignature } from "./signature";

// Pure module on purpose: it is called from a headless JS task, so it must not
// depend on React or the app store.

export type DetectedDraft = {
  id: string;
  uid: string;
  spaceId: string;
  draft: BankAlertDraft;
  createdAt: number;
  expiresAt: number;
  signature: string | null;
};

type StoredDraft = DetectedDraft & { receptionKey?: string };

const STORAGE_KEY = "bankAlertDrafts.v1";
const TTL_MS = 72 * 3600_000;
const DEDUPE_MS = 10 * 60_000;
const MAX_PER_UID = 20;
const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

// Opaque local id only (never a secret), so Math.random is enough.
function newId(): string {
  let id = "";
  for (let i = 0; i < 20; i++) {
    id += ID_CHARS[Math.floor(Math.random() * ID_CHARS.length)];
  }
  return id;
}

function isStored(v: unknown): v is StoredDraft {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.id === "string" &&
    typeof e.uid === "string" &&
    typeof e.spaceId === "string" &&
    typeof e.createdAt === "number" &&
    typeof e.expiresAt === "number" &&
    !!e.draft &&
    typeof e.draft === "object"
  );
}

// A failed keystore read throws: callers must not write after it, or they would
// overwrite every stored draft. Only an unparsable or invalid value is empty.
async function readAll(): Promise<StoredDraft[]> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isStored) : [];
  } catch {
    return [];
  }
}

// Read-only callers degrade to an empty list when the keystore fails.
async function readAllSafe(): Promise<StoredDraft[]> {
  try {
    return await readAll();
  } catch {
    return [];
  }
}

async function writeAll(items: StoredDraft[]): Promise<void> {
  if (items.length === 0) {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
    return;
  }
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(items));
}

const hasStaleKey = (e: StoredDraft, now: number) =>
  e.receptionKey !== undefined && now - e.createdAt > DEDUPE_MS;

// Drops expired drafts and receptionKeys older than the dedupe window. Every
// store operation prunes, so a stale key can only survive until the next one.
function prune(all: StoredDraft[], now: number): StoredDraft[] {
  return all
    .filter((e) => e.expiresAt >= now)
    .map((e) => {
      if (!hasStaleKey(e, now)) return e;
      const { receptionKey: _dropped, ...rest } = e;
      return rest as StoredDraft;
    });
}

// Serialize every read-modify-write to avoid lost updates between callers.
let chain: Promise<unknown> = Promise.resolve();
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task, task);
  chain = run.catch(() => undefined);
  return run;
}

// Reads persist the pruned list when expired drafts or stale keys are found
// (same serialized chain).
async function pruneOnRead(all: StoredDraft[], now: number): Promise<void> {
  if (!all.some((e) => e.expiresAt < now || hasStaleKey(e, now))) return;
  try {
    await serialized(async () => writeAll(prune(await readAll(), now)));
  } catch {
    // Best effort; the next operation prunes again.
  }
}

export function saveDetectedDraft(
  input: { uid: string; spaceId: string; draft: BankAlertDraft; receptionKey?: string },
  now: number = Date.now(),
): Promise<DetectedDraft | null> {
  return serialized(async () => {
    const all = await readAll();
    const kept = prune(all, now);

    const signature = crossChannelSignature(input.draft);
    const duplicate = kept.some(
      (e) =>
        e.uid === input.uid &&
        now - e.createdAt <= DEDUPE_MS &&
        ((input.receptionKey !== undefined && e.receptionKey === input.receptionKey) ||
          (signature !== null && e.signature === signature)),
    );
    if (duplicate) {
      await writeAll(kept);
      return null;
    }

    const entry: StoredDraft = {
      id: newId(),
      uid: input.uid,
      spaceId: input.spaceId,
      draft: input.draft,
      createdAt: now,
      expiresAt: now + TTL_MS,
      signature,
      ...(input.receptionKey !== undefined ? { receptionKey: input.receptionKey } : {}),
    };
    kept.push(entry);

    // Cap per uid: keep the newest MAX_PER_UID.
    const mine = kept
      .filter((e) => e.uid === input.uid)
      .sort((a, b) => b.createdAt - a.createdAt);
    const dropped = new Set(mine.slice(MAX_PER_UID).map((e) => e.id));
    await writeAll(kept.filter((e) => !dropped.has(e.id)));

    const { receptionKey: _key, ...result } = entry;
    return result;
  });
}

function strip({ receptionKey: _key, ...rest }: StoredDraft): DetectedDraft {
  return rest;
}

export async function listDetectedDrafts(
  uid: string,
  spaceId: string,
  now: number = Date.now(),
): Promise<DetectedDraft[]> {
  const all = await readAllSafe();
  await pruneOnRead(all, now);
  return all
    .filter((e) => e.uid === uid && e.spaceId === spaceId && e.expiresAt >= now)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(strip);
}

export async function getDetectedDraft(
  id: string,
  uid: string,
  spaceId: string,
  now: number = Date.now(),
): Promise<DetectedDraft | null> {
  const all = await readAllSafe();
  await pruneOnRead(all, now);
  const found = all.find(
    (e) => e.id === id && e.uid === uid && e.spaceId === spaceId && e.expiresAt >= now,
  );
  return found ? strip(found) : null;
}

export function consumeDetectedDraft(id: string): Promise<void> {
  return serialized(async () => {
    const all = prune(await readAll(), Date.now());
    await writeAll(all.filter((e) => e.id !== id));
  });
}

// Keeps only the drafts of `exceptUid`; with undefined (no session) drops all.
export function clearDetectedDrafts({ exceptUid }: { exceptUid: string | undefined }): Promise<void> {
  return serialized(async () => {
    if (exceptUid === undefined) return writeAll([]);
    const all = prune(await readAll(), Date.now());
    await writeAll(all.filter((e) => e.uid === exceptUid));
  });
}
