import AsyncStorage from "@react-native-async-storage/async-storage";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import * as Notifications from "expo-notifications";
import { signOut } from "firebase/auth";
import { Platform } from "react-native";
import { z } from "zod";
import { auth } from "@/src/database";
import { clearInviteDismissal } from "@/src/features/bank-alerts/inviteDismissal";
import { clearPendingHouseholdBillCreations } from "@/src/features/bills/pendingHouseholdBillCreation";
import { clearPendingConsent } from "@/src/features/privacy-consent/pending";
import { deletionToken, getDeletionStatus } from "./repository";

const latestReceipt = "@easy-expenses/deletion-receipt";
const pendingPrefix = "@easy-expenses/deletion-pending/";
const pendingKey = (uid: string) => `${pendingPrefix}${encodeURIComponent(uid)}`;
const pendingDeletion = z.object({
  receipt: deletionToken,
  personalIds: z.array(z.string()),
  notificationIds: z.array(z.string()),
});
type PendingDeletion = z.infer<typeof pendingDeletion>;
const cleanupInFlight = new Map<string, Promise<void>>();

export const getLatestReceipt = () => AsyncStorage.getItem(latestReceipt);
async function readPendingDeletion(uid: string) {
  const raw = await AsyncStorage.getItem(pendingKey(uid));
  return raw ? pendingDeletion.parse(JSON.parse(raw)) : null;
}

export async function getPendingReceipt(uid: string) {
  return (await readPendingDeletion(uid))?.receipt ?? null;
}

export const savePendingReceipt = (uid: string, pending: PendingDeletion) =>
  AsyncStorage.multiSet([[latestReceipt, pending.receipt], [pendingKey(uid), JSON.stringify(pending)]]);

async function cleanUpDevice(uid: string) {
  const pending = await readPendingDeletion(uid);
  if (!pending) return;
  const user = auth.currentUser;
  if (user?.uid === uid) await signOut(auth);

  const tasks: Promise<unknown>[] = [
    clearPendingHouseholdBillCreations(uid), clearPendingConsent(uid), clearInviteDismissal(uid),
  ];
  if (Platform.OS !== "web") {
    const spaces = new Set(pending.personalIds);
    const identifiers = new Set(pending.notificationIds);
    tasks.push((async () => {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      await Promise.all(scheduled.filter(({ content, identifier }) => {
        const space = content.data?.personalBillSpace;
        return content.data?.householdBillUser === uid || identifiers.has(identifier)
          || (typeof space === "string" && spaces.has(space));
      }).map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
    })());
    if (user?.uid === uid && user.providerData.some(({ providerId }) => providerId === "google.com")) {
      tasks.push(GoogleSignin.signOut());
    }
  }
  const results = await Promise.allSettled(tasks);
  if (results.some(({ status }) => status === "rejected")) {
    throw new Error("No pudimos terminar la limpieza en este dispositivo.");
  }
  await AsyncStorage.removeItem(pendingKey(uid));
}

export function cleanUpDeletedAccount(uid: string) {
  const working = cleanupInFlight.get(uid);
  if (working) return working;
  const next = cleanUpDevice(uid).finally(() => cleanupInFlight.delete(uid));
  cleanupInFlight.set(uid, next);
  return next;
}

export async function resumeAcceptedDeletions() {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(pendingPrefix));
  await Promise.allSettled(keys.map(async (key) => {
    const uid = decodeURIComponent(key.slice(pendingPrefix.length));
    const receipt = await getPendingReceipt(uid);
    if (!receipt) return;
    await getDeletionStatus(receipt);
    await cleanUpDeletedAccount(uid);
  }));
}
