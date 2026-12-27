import * as SecureStore from "expo-secure-store";

import { enabledPushSources, setChannelEnabled, setPushSources, type BankAlertChannel } from "../../../../modules/bank-alerts";

// Who the background task saves drafts for, and which channels that person
// accepted. No React or app store: the headless task reads it with no UI.

// The disclosure each channel was accepted under. Push is at v2 since it covers the
// bank apps the person chooses; v1 named two banks.
export const DETECTION_CONSENT_VERSION: Record<BankAlertChannel, "v1" | "v2"> = { push: "v2", sms: "v1" };

export type DetectionConsent = { version: "v1" | "v2"; acceptedAt: number };

type DetectionScope = { uid: string; spaceId: string; timezone: string };
export type Detection = DetectionScope & {
  channels: Partial<Record<BankAlertChannel, DetectionConsent>>;
  // Accepted, but the person was sent to grant the Android access at `since`. Kept
  // apart from `channels`, so the background task never takes it as an active consent.
  awaitingAccess?: Partial<Record<BankAlertChannel, DetectionConsent & { since: number }>>;
};

export const AWAITING_ACCESS_MS = 24 * 60 * 60 * 1000;

/** Whether a mark can no longer start its channel. One dated in the future cannot be trusted. */
export const isAwaitingExpired = (since: number, now: number = Date.now()) =>
  now < since || now - since > AWAITING_ACCESS_MS;

// Default SecureStore options, as in draftStore: on Android the key asks for no
// authentication, so it can also be read while the phone is locked.
const STORAGE_KEY = "bankAlertDetection.v1";
const CHANNELS: BankAlertChannel[] = ["push", "sms"];

function isConsent(value: unknown, channel: BankAlertChannel): value is DetectionConsent {
  if (!value || typeof value !== "object") return false;
  const { version, acceptedAt } = value as Record<string, unknown>;
  return version === DETECTION_CONSENT_VERSION[channel] && typeof acceptedAt === "number";
}

// Keeps only valid consents, so a channel accepted under another version of the
// disclosure counts as not accepted.
function parse(raw: string): Detection | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const { uid, spaceId, timezone, channels, awaitingAccess } = value as Record<string, unknown>;
  if (typeof uid !== "string" || typeof spaceId !== "string" || typeof timezone !== "string") return null;
  const stored = (channels ?? {}) as Record<string, unknown>;
  const accepted: Detection["channels"] = {};
  for (const channel of CHANNELS) {
    const consent = stored[channel];
    if (isConsent(consent, channel)) accepted[channel] = consent;
  }
  const waiting = (awaitingAccess ?? {}) as Record<string, unknown>;
  const awaiting: Detection["awaitingAccess"] = {};
  for (const channel of CHANNELS) {
    const consent = waiting[channel];
    if (!isConsent(consent, channel)) continue;
    const { since } = consent as DetectionConsent & { since?: unknown };
    if (typeof since === "number") awaiting[channel] = { ...consent, since };
  }
  return { uid, spaceId, timezone, channels: accepted, ...(Object.keys(awaiting).length ? { awaitingAccess: awaiting } : {}) };
}

async function read(): Promise<Detection | null> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEY);
  return raw ? parse(raw) : null;
}

const write = (detection: Detection) => SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(detection));

function without({ channels, awaitingAccess = {}, ...scope }: Detection, channel: BankAlertChannel): Detection {
  const { [channel]: _removed, ...rest } = channels;
  const { [channel]: _waiting, ...awaiting } = awaitingAccess;
  return { ...scope, channels: rest, awaitingAccess: awaiting };
}

// The record for `scope` without `channel`; nothing is inherited from another account.
const baseFor = ({ uid, spaceId, timezone }: DetectionScope, current: Detection | null, channel: BankAlertChannel) =>
  without({ ...(current?.uid === uid ? current : { channels: {} }), uid, spaceId, timezone }, channel);

// Reads wait their turn too: after a sign-out starts, nobody sees its record.
let chain: Promise<unknown> = Promise.resolve();
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task, task);
  chain = run.catch(() => undefined);
  return run;
}

// Runs every step even if an earlier one fails, then throws the first error.
async function runAll(steps: (() => unknown)[]): Promise<void> {
  const errors: unknown[] = [];
  for (const step of steps) {
    try {
      await step();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0) throw errors[0];
}

const stopChannels = (channels: BankAlertChannel[]) =>
  channels.map((channel) => () => setChannelEnabled(channel, false));

// The chosen banks are part of the push consent and leave with it. Losing only the
// Android access keeps both.
const forgetBanks = (channel: BankAlertChannel) => channel === "push" ? [() => setPushSources([])] : [];

/**
 * Null means there is no session to save drafts for. A session with every
 * channel turned off keeps its record, with no channels. Throws if the keystore
 * cannot be read.
 */
export function readDetection(): Promise<Detection | null> {
  return serialized(read);
}

// Channels turned off or declined in this process. The record on disk may still
// hold their mark if it could not be written, so they are not completed until the
// person accepts again.
const withdrawn = new Set<BankAlertChannel>();

function withdraw(channel: BankAlertChannel): Promise<void> {
  withdrawn.add(channel);
  return runAll([() => removeConsent(channel), ...forgetBanks(channel)]);
}

async function removeConsent(channel: BankAlertChannel): Promise<void> {
  const current = await read();
  if (!current) return;
  const rest = without(current, channel);
  try {
    await write(rest);
  } catch (error) {
    if (Object.keys({ ...rest.channels, ...rest.awaitingAccess }).length > 0) throw error;
    // Nothing else to keep, and deleting may work where writing did not.
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  }
}

async function enable(
  scope: DetectionScope, channel: BankAlertChannel, acceptedAt: number, banks?: string[],
): Promise<void> {
  // A failed activation is not accepted: neither its consent nor its banks stay. But
  // a held one that could not be written yet keeps its mark for the next try.
  let revoke = banks !== undefined;
  try {
    if (banks) setPushSources(banks);
    const base = baseFor(scope, await read(), channel);
    const next: Detection = { ...base, channels: { ...base.channels, [channel]: { version: DETECTION_CONSENT_VERSION[channel], acceptedAt } } };
    await write(next);
    revoke = true;
    withdrawn.delete(channel);
    await runAll(stopWithoutConsent(next));
    setChannelEnabled(channel, true);
  } catch (error) {
    // If withdrawing fails too the consent may stay, but the channel is off.
    await runAll([...stopChannels([channel]), ...(revoke ? [() => withdraw(channel)] : [])]).catch(() => undefined);
    throw error;
  }
}

/**
 * Stores the chosen banks (push only) and the consent, and then starts the
 * capture. If it throws, the channel is off.
 */
export function enableChannel(
  scope: DetectionScope,
  channel: BankAlertChannel,
  now: number = Date.now(),
  banks?: string[],
): Promise<void> {
  return serialized(() => enable(scope, channel, now, banks));
}

/**
 * Stores an accepted channel that still lacks its Android access. Nothing is
 * captured until completeActivation, even if the app restarts meanwhile. Pass
 * `acceptedAt` when the consent was given before; without `banks`, the ones
 * chosen then stay.
 */
export function holdForAccess(
  scope: DetectionScope,
  channel: BankAlertChannel,
  now: number = Date.now(),
  acceptedAt: number = now,
  banks?: string[],
): Promise<void> {
  return serialized(async () => {
    await runAll(stopChannels([channel]));
    try {
      if (banks) setPushSources(banks);
      await hold(scope, channel, now, acceptedAt);
    } catch (error) {
      if (banks) await withdraw(channel).catch(() => undefined);
      throw error;
    }
  });
}

async function hold(scope: DetectionScope, channel: BankAlertChannel, since: number, acceptedAt: number): Promise<void> {
  const base = baseFor(scope, await read(), channel);
  const next: Detection = {
    ...base,
    awaitingAccess: {
      ...base.awaitingAccess,
      [channel]: { version: DETECTION_CONSENT_VERSION[channel], acceptedAt, since },
    },
  };
  await write(next);
  withdrawn.delete(channel);
  await runAll(stopWithoutConsent(next));
}

/**
 * Adds or removes one bank, keeping the others, installed or not. Does nothing if
 * `uid` no longer has push on: its choice left with the consent.
 */
export function setBankChosen(uid: string, packageName: string, chosen: boolean): Promise<void> {
  return serialized(async () => {
    const current = await read();
    if (current?.uid !== uid || !current.channels.push) return;
    const others = enabledPushSources().filter((name) => name !== packageName);
    setPushSources(chosen ? [...others, packageName] : others);
  });
}

/**
 * Starts a channel held for its access, keeping the date of the consent. Call it
 * only once the access is there. A mark that may not start it (withdrawn, dated
 * in the future or more than 24 hours old) is erased: the person turns it on again.
 */
export function completeActivation(
  uid: string,
  channel: BankAlertChannel,
  now: number = Date.now(),
): Promise<void> {
  return serialized(async () => {
    const current = await read();
    const held = current?.uid === uid ? current.awaitingAccess?.[channel] : undefined;
    if (!current || !held) return;
    if (withdrawn.has(channel) || isAwaitingExpired(held.since, now)) {
      // If it stays on disk, this process still remembers not to use it.
      await withdraw(channel).catch(() => undefined);
      return;
    }
    await enable(current, channel, held.acceptedAt);
  });
}

/** Stops the capture and withdraws the consent; one failing does not skip the other. */
export function disableChannel(channel: BankAlertChannel): Promise<void> {
  return serialized(() => runAll([
    ...stopChannels([channel]),
    () => withdraw(channel),
  ]));
}

const stopWithoutConsent = (detection: Detection | null) =>
  stopChannels(CHANNELS.filter((channel) => !detection?.channels[channel]));

/** For an alert that arrived from a channel nobody accepted. Queued, so it cannot undo an activation in progress. */
export function stopUnconsentedChannels(): Promise<void> {
  return serialized(async () => runAll(stopWithoutConsent(await read())));
}

/**
 * Keeps only the record of `exceptUid`; with undefined (no session) it removes
 * any. Every channel without a consent in the kept record stops capturing, and
 * the chosen banks go unless push is accepted or waiting for its access. If the
 * record cannot be read, all channels stop and it stays for the next try.
 */
export function clearDetection({ exceptUid }: { exceptUid: string | undefined }): Promise<void> {
  if (exceptUid === undefined) {
    // Now, without waiting for the queue. Repeated below, after any activation
    // in progress, and that is where a failure is reported. No await here: the
    // cleanup must join the queue before the caller does anything else.
    for (const stop of stopChannels(CHANNELS)) {
      try {
        stop();
      } catch {
        // Repeated below.
      }
    }
  }
  return serialized(async () => {
    let current: Detection | null = null;
    // Signing out must not depend on being able to read the record.
    if (exceptUid !== undefined) {
      try {
        current = await read().catch(read);
      } catch (error) {
        await runAll(stopChannels(CHANNELS)).catch(() => undefined);
        throw error;
      }
    }
    const kept = current?.uid === exceptUid ? current : null;
    if (!kept) CHANNELS.forEach((channel) => withdrawn.add(channel));
    await runAll([
      ...stopWithoutConsent(kept),
      async () => {
        if (!kept) await SecureStore.deleteItemAsync(STORAGE_KEY);
      },
      ...(kept?.channels.push || kept?.awaitingAccess?.push ? [] : forgetBanks("push")),
    ]);
  });
}
