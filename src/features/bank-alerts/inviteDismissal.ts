import AsyncStorage from "@react-native-async-storage/async-storage";

// «Ahora no» on the invitation to detect movements, for one account on this phone.
const dismissedKey = (uid: string) => `easy-expenses:bank-alert-invite:${uid}`;

// Until the app restarts it stays dismissed even if it could not be stored.
const dismissed = new Set<string>();

/** Throws if it cannot be read. */
export const isInviteDismissed = async (uid: string) =>
  dismissed.has(uid) || await AsyncStorage.getItem(dismissedKey(uid)) !== null;

export async function dismissInvite(uid: string) {
  dismissed.add(uid);
  await AsyncStorage.setItem(dismissedKey(uid), "dismissed");
}

export async function clearInviteDismissal(uid: string) {
  dismissed.delete(uid);
  await AsyncStorage.removeItem(dismissedKey(uid));
}
