import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { signOut } from "firebase/auth";
import { getDeletionStatus } from "./repository";
import { getPendingReceipt, resumeAcceptedDeletions, savePendingReceipt } from "./device";

jest.mock("@react-native-async-storage/async-storage", () => {
  const values = new Map();
  return {
    getAllKeys: async () => [...values.keys()],
    getItem: async (key: string) => values.get(key) ?? null,
    multiSet: async (entries: [string, string][]) => { for (const [key, value] of entries) values.set(key, value); },
    removeItem: async (key: string) => { values.delete(key); },
  };
});
jest.mock("@react-native-google-signin/google-signin", () => ({ GoogleSignin: {} }));
jest.mock("expo-notifications", () => ({
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
}));
jest.mock("firebase/auth", () => ({ signOut: jest.fn() }));
jest.mock("react-native", () => ({ Platform: { OS: "ios" } }));
jest.mock("@/src/database", () => ({ auth: { currentUser: { uid: "another-account" } } }));
jest.mock("@/src/config/config", () => ({ USE_FIREBASE_EMULATOR: true, FIREBASE_EMULATOR_HOST: "127.0.0.1" }));
jest.mock("@/src/features/bills/pendingHouseholdBillCreation", () => ({
  clearPendingHouseholdBillCreations: async () => {},
}));
jest.mock("@/src/data/firebase/householdFunctions", () => ({}));
jest.mock("./repository", () => ({
  ...jest.requireActual("./repository"),
  getDeletionStatus: jest.fn(),
}));

it("reanuda la limpieza sin cerrar otra sesión ni cancelar avisos ajenos o sin evidencia", async () => {
  const uid = "synthetic-account-to-delete";
  const receipt = "5".repeat(64);
  const consent = JSON.stringify({ version: "v1" });
  await AsyncStorage.multiSet([
    [`easy-expenses:privacy-consent:${uid}`, consent],
    ["easy-expenses:privacy-consent:another-account", consent],
    [`easy-expenses:bank-alert-invite:${uid}`, "dismissed"],
    ["easy-expenses:bank-alert-invite:another-account", "dismissed"],
  ]);
  await savePendingReceipt(uid, { receipt, personalIds: ["own-space"], notificationIds: ["own-historical"] });
  jest.mocked(getDeletionStatus).mockResolvedValue("completed");
  jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockImplementation(async () => [
    { identifier: "own-historical", content: { data: {} } },
    { identifier: "own-new", content: { data: { personalBillSpace: "own-space" } } },
    { identifier: "own-household", content: { data: { householdBillUser: uid } } },
    { identifier: "other", content: { data: { householdBillUser: "another-account" } } },
    { identifier: "unknown", content: { data: {} } },
  ] as Notifications.NotificationRequest[]);
  jest.mocked(Notifications.cancelScheduledNotificationAsync)
    .mockRejectedValueOnce(new Error("Fallo temporal"))
    .mockResolvedValue(undefined);

  await resumeAcceptedDeletions();
  expect(await getPendingReceipt(uid)).toBe(receipt);
  await resumeAcceptedDeletions();
  expect(await getPendingReceipt(uid)).toBeNull();
  expect(signOut).not.toHaveBeenCalled();
  const cancelled = jest.mocked(Notifications.cancelScheduledNotificationAsync).mock.calls.map(([id]) => id);
  expect(new Set(cancelled)).toEqual(new Set(["own-historical", "own-new", "own-household"]));
  expect(await AsyncStorage.getItem("@easy-expenses/deletion-receipt")).toBe(receipt);
  expect(await AsyncStorage.getItem(`easy-expenses:privacy-consent:${uid}`)).toBeNull();
  expect(await AsyncStorage.getItem("easy-expenses:privacy-consent:another-account")).toBe(consent);
  expect(await AsyncStorage.getItem(`easy-expenses:bank-alert-invite:${uid}`)).toBeNull();
  expect(await AsyncStorage.getItem("easy-expenses:bank-alert-invite:another-account")).toBe("dismissed");
});
