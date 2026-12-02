import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from "firebase/functions";
import { doc, getDocFromServer } from "firebase/firestore";
import { FIREBASE_EMULATOR_HOST, USE_FIREBASE_EMULATOR } from "@/src/config/config";
import { database } from "@/src/database";

export type HouseholdMembershipRequest =
  | { spaceId: string; action: "preview" | "leave" }
  | { spaceId: string; action: "transfer"; successorUid: string };

export type HouseholdMembershipResult =
  | { kind: "candidate"; uid: string; name: string }
  | { kind: "transferred"; ownerId: string }
  | { kind: "no-successor" }
  | { kind: "left" };

let functions: Functions | undefined;

export async function manageHouseholdMembership(input: HouseholdMembershipRequest) {
  if (!functions) {
    functions = getFunctions(database.app);
    if (USE_FIREBASE_EMULATOR) connectFunctionsEmulator(functions, FIREBASE_EMULATOR_HOST, 5001);
  }
  const call = httpsCallable<HouseholdMembershipRequest, HouseholdMembershipResult>(functions, "manageHouseholdMembership");
  return (await call(input)).data;
}

export async function hasSpaceRefFromServer(uid: string, spaceId: string) {
  return (await getDocFromServer(doc(database, "users", uid, "spaceRefs", spaceId))).exists();
}
