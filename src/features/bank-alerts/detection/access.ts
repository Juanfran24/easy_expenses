import { Linking, PermissionsAndroid } from "react-native";
import {
  hasNotificationAccess,
  openNotificationAccessSettings,
  setChannelEnabled,
  type BankAlertChannel,
} from "../../../../modules/bank-alerts";
import { completeActivation } from "./settings";

export const CHANNELS: BankAlertChannel[] = ["push", "sms"];

type ChannelAccess = {
  has(): Promise<boolean>;
  /** Asks for it. May resolve before the person answers, as when it opens Settings. */
  request(): Promise<void>;
  /** Opens where it can always be granted, even if Android no longer shows its dialog. */
  openSettings(): Promise<void>;
};

/** What Android asks for before a channel can receive anything. */
export const CHANNEL_ACCESS: Record<BankAlertChannel, ChannelAccess> = {
  push: {
    has: async () => hasNotificationAccess(),
    request: openNotificationAccessSettings,
    openSettings: openNotificationAccessSettings,
  },
  sms: {
    has: async () => PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS),
    // The answer is not needed: the caller checks the access again. After a
    // permanent denial there is no dialog and the channel shows that it is missing.
    request: async () => { await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS); },
    openSettings: async () => Linking.openSettings(),
  },
};

/** False if it cannot be checked: a channel is never on without a confirmed access. */
export const hasAccess = (channel: BankAlertChannel): Promise<boolean> =>
  CHANNEL_ACCESS[channel].has().catch(() => false);

/**
 * Turns off the capture of every channel whose Android access is missing. Turning
 * it on again ignores whatever arrived before, so an alert that came without
 * access is never read. The consent stays: the channel shows that access is missing.
 */
export async function stopChannelsWithoutAccess(): Promise<void> {
  for (const channel of CHANNELS) {
    if (await hasAccess(channel)) continue;
    try {
      // Even if it already looks off: after a failed write the disk may still say on.
      setChannelEnabled(channel, false);
    } catch {
      // Not stored on disk, but already off for this process. Tried again on
      // the next return to the foreground.
    }
  }
}

/**
 * Finishes the activations that were only waiting for their Android access. A
 * consent alone is not enough: if the access comes back on its own, the person
 * turns the channel on again.
 */
export async function completeActivations(uid: string, channels: BankAlertChannel[] = CHANNELS): Promise<void> {
  for (const channel of channels) {
    if (await hasAccess(channel)) await completeActivation(uid, channel);
  }
}
