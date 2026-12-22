import { requireOptionalNativeModule } from "expo";

export type BankAlertChannel = "push" | "sms";

// Payload of the headless task. `text` must stay in memory only.
export type BankAlertEvent = {
  channel: BankAlertChannel;
  text: string;
  receivedAt: number;
  receptionKey: string;
  sourceKey: string;
};

// Must match TASK_NAME in BankAlertTaskService.kt.
export const BANK_ALERT_TASK = "BankAlertTask";

type BankAlertsNativeModule = {
  isChannelAvailable(channel: BankAlertChannel): boolean;
  hasNotificationAccess(): boolean;
  openNotificationAccessSettings(): Promise<void>;
  setChannelEnabled(channel: BankAlertChannel, enabled: boolean): void;
  isChannelEnabled(channel: BankAlertChannel): boolean;
  installedPushSources(): string[];
  enabledPushSources(): string[];
  setPushSources(packages: string[]): void;
};

// Null on iOS, web, Jest and Android builds without the module: every function
// below then reports an inactive channel.
const native = requireOptionalNativeModule<BankAlertsNativeModule>("BankAlerts");

export function isChannelAvailable(channel: BankAlertChannel): boolean {
  return native?.isChannelAvailable(channel) ?? false;
}

export function hasNotificationAccess(): boolean {
  return native?.hasNotificationAccess() ?? false;
}

export async function openNotificationAccessSettings(): Promise<void> {
  await native?.openNotificationAccessSettings();
}

/**
 * Enabling an enabled channel changes nothing; enabling a disabled one ignores
 * whatever arrived before. Throws if the change cannot be stored, or when
 * enabling a channel this build does not support.
 */
export function setChannelEnabled(channel: BankAlertChannel, enabled: boolean): void {
  native?.setChannelEnabled(channel, enabled);
}

export function isChannelEnabled(channel: BankAlertChannel): boolean {
  return native?.isChannelEnabled(channel) ?? false;
}

/** Packages of the bank list that are installed on this phone. */
export function installedPushSources(): string[] {
  return native?.installedPushSources() ?? [];
}

/** Banks the person chose for notification detection, installed or not. */
export function enabledPushSources(): string[] {
  return native?.enabledPushSources() ?? [];
}

/**
 * Replaces the chosen banks; a newly added one ignores whatever arrived before.
 * Throws if a package is not in the list or the choice cannot be stored.
 */
export function setPushSources(packages: string[]): void {
  native?.setPushSources(packages);
}
