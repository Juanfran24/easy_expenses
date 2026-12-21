import * as SecureStore from "expo-secure-store";

import { setChannelEnabled, type BankAlertChannel } from "../../../../modules/bank-alerts";

// Who the background task saves drafts for, and which channels that person
// accepted. No React or app store: the headless task reads it with no UI.

export type DetectionConsent = { version: "v1"; acceptedAt: number };

type DetectionScope = { uid: string; spaceId: string; timezone: string };
export type Detection = DetectionScope & {
  channels: Partial<Record<BankAlertChannel, DetectionConsent>>;
};

// Default SecureStore options, as in draftStore: on Android the key asks for no
// authentication, so it can also be read while the phone is locked.
const STORAGE_KEY = "bankAlertDetection.v1";
const CHANNELS: BankAlertChannel[] = ["push", "sms"];

function isConsent(value: unknown): value is DetectionConsent {
  if (!value || typeof value !== "object") return false;
  const { version, acceptedAt } = value as Record<string, unknown>;
  return version === "v1" && typeof acceptedAt === "number";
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
  const { uid, spaceId, timezone, channels } = value as Record<string, unknown>;
  if (typeof uid !== "string" || typeof spaceId !== "string" || typeof timezone !== "string") return null;
  const stored = (channels ?? {}) as Record<string, unknown>;
  const accepted: Detection["channels"] = {};
  for (const channel of CHANNELS) {
    const consent = stored[channel];
    if (isConsent(consent)) accepted[channel] = consent;
  }
  return { uid, spaceId, timezone, channels: accepted };
}

async function read(): Promise<Detection | null> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEY);
  return raw ? parse(raw) : null;
}

const write = (detection: Detection) => SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(detection));

function without({ channels, ...scope }: Detection, channel: BankAlertChannel): Detection {
  const { [channel]: _removed, ...rest } = channels;
  return { ...scope, channels: rest };
}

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

/**
 * Null means there is no session to save drafts for. A session with every
 * channel turned off keeps its record, with no channels. Throws if the keystore
 * cannot be read.
 */
export function readDetection(): Promise<Detection | null> {
  return serialized(read);
}

/** Stores the consent and then starts the capture. If it throws, the channel is off. */
export function enableChannel(
  scope: DetectionScope,
  channel: BankAlertChannel,
  now: number = Date.now(),
): Promise<void> {
  return serialized(async () => {
    try {
      const current = await read();
      const { uid, spaceId, timezone } = scope;
      const next: Detection = {
        uid,
        spaceId,
        timezone,
        channels: {
          ...(current?.uid === uid ? current.channels : {}),
          [channel]: { version: "v1", acceptedAt: now },
        },
      };
      await write(next);
      try {
        await runAll(stopWithoutConsent(next));
        setChannelEnabled(channel, true);
      } catch (error) {
        // If this fails too the consent stays, but the channel is off (see below).
        await write(without(next, channel)).catch(() => undefined);
        throw error;
      }
    } catch (error) {
      await runAll(stopChannels([channel])).catch(() => undefined);
      throw error;
    }
  });
}

/** Stops the capture and withdraws the consent; one failing does not skip the other. */
export function disableChannel(channel: BankAlertChannel): Promise<void> {
  return serialized(() => runAll([
    ...stopChannels([channel]),
    async () => {
      const current = await read();
      if (current) await write(without(current, channel));
    },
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
 * any. Every channel without a consent in the kept record stops capturing. If
 * the record cannot be read, all of them stop and it stays for the next try.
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
    await runAll([
      ...stopWithoutConsent(kept),
      async () => {
        if (!kept) await SecureStore.deleteItemAsync(STORAGE_KEY);
      },
    ]);
  });
}
