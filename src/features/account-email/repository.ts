import { FirebaseError } from "firebase/app";
import { sendEmailVerification, sendPasswordResetEmail, type User } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { auth } from "@/src/database";
import { getHouseholdFunctions } from "@/src/data/firebase/householdFunctions";

type AccountEmailRequest = { kind: "verify"; expectedUid: string } | { kind: "reset"; email: string };

// A person waits on this screen; past this time Firebase's own email takes over.
const timeout = 15_000;
// Firebase would only repeat these answers, or skip the limit that was just reached.
const final = ["functions/resource-exhausted", "functions/invalid-argument"];

async function send(request: AccountEmailRequest, withFirebase: () => Promise<void>) {
  try {
    await httpsCallable<AccountEmailRequest, unknown>(getHouseholdFunctions(), "sendAccountEmail", { timeout })(request);
  } catch (error) {
    if (error instanceof FirebaseError && final.includes(error.code)) throw error;
    await withFirebase();
  }
}

export function sendVerification(user: User) {
  return send({ kind: "verify", expectedUid: user.uid }, () => sendEmailVerification(user));
}

export function sendPasswordReset(email: string) {
  return send({ kind: "reset", email }, () => sendPasswordResetEmail(auth, email).catch((error) => {
    // Same answer whether or not the account exists.
    if (!(error instanceof FirebaseError && error.code === "auth/user-not-found")) throw error;
  }));
}
