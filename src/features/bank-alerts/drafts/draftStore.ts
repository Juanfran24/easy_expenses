import * as SecureStore from "expo-secure-store";

import type { BankAlertDraft } from "../parseBankAlert";
import { fillMissing, matchMovement, type MovementMatch } from "./signature";

// Pure module on purpose: it is called from a headless JS task, so it must not
// depend on React or the app store.

export type DetectedDraft = {
  id: string;
  uid: string;
  spaceId: string;
  draft: BankAlertDraft;
  createdAt: number;
  expiresAt: number;
};

// Both key lists hold salted hashes and live at most DEDUPE_MS. They cover the
// original alert plus any alert from another source matched to this draft.
type StoredDraft = DetectedDraft & {
  receptionKeys?: string[];
  sourceKeys?: string[];
  // Tombstone: already saved or discarded, kept only to deduplicate.
  settled?: true;
};

// Entries written before sources were tracked.
type LegacyDraft = StoredDraft & { signature?: unknown; receptionKey?: string };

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

function isStored(v: unknown): v is LegacyDraft {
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

function upgrade({ signature: _signature, receptionKey, ...entry }: LegacyDraft): StoredDraft {
  return receptionKey === undefined ? entry : { ...entry, receptionKeys: [receptionKey] };
}

// A failed keystore read throws: callers must not write after it, or they would
// overwrite every stored draft. Only an unparsable or invalid value is empty.
async function readAll(): Promise<StoredDraft[]> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isStored).map(upgrade) : [];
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

const inDedupeWindow = (e: StoredDraft, now: number) => now - e.createdAt <= DEDUPE_MS;

const isStale = (e: StoredDraft, now: number) =>
  e.expiresAt < now ||
  (!inDedupeWindow(e, now) && !!(e.settled || e.receptionKeys || e.sourceKeys));

// Drops expired drafts, plus tombstones and keys older than the dedupe window.
// Every store operation prunes, so stale data only survives until the next one.
function prune(all: StoredDraft[], now: number): StoredDraft[] {
  return all
    .filter((e) => e.expiresAt >= now && (!e.settled || inDedupeWindow(e, now)))
    .map((e) => (isStale(e, now) ? strip(e) : e));
}

// Serialize every read-modify-write to avoid lost updates between callers.
let chain: Promise<unknown> = Promise.resolve();
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task, task);
  chain = run.catch(() => undefined);
  return run;
}

// Reads persist the pruned list when it holds stale data (same
// serialized chain).
async function pruneOnRead(all: StoredDraft[], now: number): Promise<void> {
  if (!all.some((e) => isStale(e, now))) return;
  try {
    await serialized(async () => writeAll(prune(await readAll(), now)));
  } catch {
    // Best effort; the next operation prunes again.
  }
}

/** Erases expired drafts from disk. For each opening of the app: reads only do it when a view lists them. */
export async function pruneDetectedDrafts(): Promise<void> {
  await pruneOnRead(await readAllSafe(), Date.now());
}

const isCloser = (a: MovementMatch, b: MovementMatch) =>
  a.minutes !== b.minutes ? a.minutes < b.minutes : a.sharesDetail && !b.sharesDetail;

// Each draft absorbs one alert per source. A second one from the same source is
// a real repeated movement, even if the first was absorbed.
function findSameMovement(
  recent: StoredDraft[],
  draft: BankAlertDraft,
  sourceKey: string,
): StoredDraft | undefined {
  let best: { entry: StoredDraft; match: MovementMatch } | undefined;
  for (const entry of recent) {
    if (!entry.sourceKeys || entry.sourceKeys.includes(sourceKey)) continue;
    const match = matchMovement(entry.draft, draft);
    if (match && (!best || isCloser(match, best.match))) best = { entry, match };
  }
  return best?.entry;
}

export function saveDetectedDraft(
  input: {
    uid: string;
    spaceId: string;
    draft: BankAlertDraft;
    receptionKey?: string;
    sourceKey?: string;
  },
  now: number = Date.now(),
): Promise<DetectedDraft | null> {
  return serialized(async () => {
    const all = await readAll();
    const kept = prune(all, now);

    const { receptionKey, sourceKey } = input;
    const recent = kept.filter((e) => e.uid === input.uid && inDedupeWindow(e, now));
    if (receptionKey !== undefined && recent.some((e) => e.receptionKeys?.includes(receptionKey))) {
      await writeAll(kept);
      return null;
    }

    const same = sourceKey === undefined ? undefined : findSameMovement(recent, input.draft, sourceKey);
    if (same && sourceKey !== undefined) {
      // Filling the gaps also keeps a third, contradictory alert from matching.
      same.draft = fillMissing(same.draft, input.draft);
      same.sourceKeys = [...(same.sourceKeys ?? []), sourceKey];
      if (receptionKey !== undefined) {
        same.receptionKeys = [...(same.receptionKeys ?? []), receptionKey];
      }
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
      ...(receptionKey !== undefined ? { receptionKeys: [receptionKey] } : {}),
      ...(sourceKey !== undefined ? { sourceKeys: [sourceKey] } : {}),
    };
    kept.push(entry);

    // Cap per uid: keep the newest MAX_PER_UID, not counting tombstones.
    const mine = kept
      .filter((e) => e.uid === input.uid && !e.settled)
      .sort((a, b) => b.createdAt - a.createdAt);
    const dropped = new Set(mine.slice(MAX_PER_UID).map((e) => e.id));
    await writeAll(kept.filter((e) => !dropped.has(e.id)));

    return strip(entry);
  });
}

function strip({ receptionKeys: _r, sourceKeys: _s, settled: _t, ...rest }: StoredDraft): DetectedDraft {
  return rest;
}

// Throws if the keystore cannot be read: for callers that must tell that apart
// from having no drafts.
export async function readDetectedDrafts(
  uid: string,
  spaceId: string,
  now: number = Date.now(),
): Promise<DetectedDraft[]> {
  const all = await readAll();
  await pruneOnRead(all, now);
  return all
    .filter((e) => e.uid === uid && e.spaceId === spaceId && !e.settled && e.expiresAt >= now)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(strip);
}

// Across all spaces. Throws like readDetectedDrafts. It never writes: the sign-out
// dialog gives this read little time, and the result is already filtered.
export async function readPendingDraftIds(uid: string, now: number = Date.now()): Promise<string[]> {
  const all = await readAll();
  return all.filter((e) => e.uid === uid && !e.settled && e.expiresAt >= now).map((e) => e.id);
}

export async function listDetectedDrafts(
  uid: string,
  spaceId: string,
  now: number = Date.now(),
): Promise<DetectedDraft[]> {
  try {
    return await readDetectedDrafts(uid, spaceId, now);
  } catch {
    return [];
  }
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
    (e) =>
      e.id === id && e.uid === uid && e.spaceId === spaceId && !e.settled && e.expiresAt >= now,
  );
  return found ? strip(found) : null;
}

// Saved or discarded: inside the dedupe window it stays as a hidden tombstone,
// so a late alert about the same movement does not bring it back.
export function consumeDetectedDraft(id: string): Promise<void> {
  return serialized(async () => {
    const now = Date.now();
    const all = await readAll();
    await writeAll(prune(all.map((e) => (e.id === id ? { ...e, settled: true as const } : e)), now));
  });
}

// Undoes a save. Unlike consuming it, no tombstone is left, so the same movement
// can still come in through another source.
export function deleteDetectedDraft(id: string): Promise<void> {
  return serialized(async () => {
    const all = await readAll();
    await writeAll(prune(all.filter((e) => e.id !== id), Date.now()));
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
