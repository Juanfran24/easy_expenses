import { getApp, initializeApp } from "firebase/app";
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from "firebase/functions";
import { z } from "zod";
import { FIREBASE_EMULATOR_HOST, USE_FIREBASE_EMULATOR } from "@/src/config/config";
import { getHouseholdFunctions } from "@/src/data/firebase/householdFunctions";
import { auth } from "@/src/database";

export const deletionToken = z.string().regex(/^[a-f0-9]{64}$/);
const household = z.object({ spaceId: z.string(), name: z.string() });
const deletionPreview = z.object({
  personalCount: z.number().int().nonnegative(),
  legacyCount: z.number().int().nonnegative(),
  personalIds: z.array(z.string()),
  notificationIds: z.array(z.string()),
  households: z.array(z.discriminatedUnion("action", [
    household.extend({ action: z.literal("leave") }),
    household.extend({ action: z.literal("close") }),
    household.extend({ action: z.literal("transfer"), successor: z.object({ uid: z.string(), name: z.string() }) }),
  ])),
  confirmation: deletionToken,
  receipt: deletionToken,
});
const deletionState = z.object({ status: z.enum(["pending", "review", "completed"]) });
export type DeletionPreview = z.infer<typeof deletionPreview>;
export type DeletionStatus = z.infer<typeof deletionState>["status"];
type DeletionCommand = { action: "preview" } | { action: "status"; receipt: string }
  | { action: "request"; confirmation: string; receipt: string };
let publicFunctions: Functions | undefined;

async function call(input: DeletionCommand) {
  return (await httpsCallable<DeletionCommand, unknown>(getHouseholdFunctions(), "manageAccountDeletion")(input)).data;
}

export async function loadDeletionPreview(expectedUid: string) {
  if (auth.currentUser?.uid !== expectedUid) throw new Error("La sesión cambió.");
  const data = await call({ action: "preview" });
  if (auth.currentUser?.uid !== expectedUid) throw new Error("La sesión cambió.");
  return deletionPreview.parse(data);
}

export async function requestAccountDeletion(confirmation: string, receipt: string) {
  return deletionState.parse(await call({ action: "request", confirmation, receipt })).status;
}

export async function getDeletionStatus(receipt: string) {
  if (!publicFunctions) {
    const anonymousApp = initializeApp(getApp().options, "account-deletion-status");
    publicFunctions = getFunctions(anonymousApp);
    if (USE_FIREBASE_EMULATOR) connectFunctionsEmulator(publicFunctions, FIREBASE_EMULATOR_HOST, 5001);
  }
  const command: DeletionCommand = { action: "status", receipt };
  const { data } = await httpsCallable<DeletionCommand, unknown>(publicFunctions, "manageAccountDeletion")(command);
  return deletionState.parse(data).status;
}
