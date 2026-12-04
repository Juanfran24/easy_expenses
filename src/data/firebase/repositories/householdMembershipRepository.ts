import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from "firebase/functions";
import { doc, getDocFromServer } from "firebase/firestore";
import { z } from "zod";
import { FIREBASE_EMULATOR_HOST, USE_FIREBASE_EMULATOR } from "@/src/config/config";
import { database } from "@/src/database";

const timestamp = z.object({ seconds: z.number().int(), nanoseconds: z.number().int().min(0).max(999_999_999) });
const role = z.enum(["owner", "editor", "viewer"]);
const guestRole = z.enum(["editor", "viewer"]);
const invitation = z.object({
  inviteId: z.string().regex(/^[a-f0-9]{64}$/), role: guestRole, expiresAt: z.number().int(),
});
const member = z.object({
  uid: z.string().min(1), name: z.string().min(1), role, joinedAt: timestamp, version: timestamp,
});
const resultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("candidate"), uid: z.string(), name: z.string() }),
  z.object({ kind: z.literal("transferred"), ownerId: z.string() }),
  z.object({ kind: z.literal("no-successor") }),
  z.object({ kind: z.literal("left") }),
  z.object({ kind: z.literal("invite-created"), code: z.string().regex(/^[A-Za-z0-9_-]{32}$/) }).extend(invitation.shape),
  z.object({ kind: z.literal("invites"), invites: z.array(invitation) }),
  z.object({ kind: z.literal("invite-revoked") }),
  z.object({ kind: z.literal("joined"), spaceId: z.string().min(1), role }),
  z.object({ kind: z.literal("already-member"), spaceId: z.string().min(1), role }),
  z.object({ kind: z.literal("members"), members: z.array(member) }),
  z.object({ kind: z.literal("role-changed") }),
  z.object({ kind: z.literal("member-removed") }),
]);

export type HouseholdGuestRole = z.infer<typeof guestRole>;
export type HouseholdMember = z.infer<typeof member>;
type ExpectedMember = Pick<HouseholdMember, "joinedAt" | "version"> & { role: HouseholdGuestRole };

export type HouseholdTransferRequest =
  | { spaceId: string; action: "preview" | "leave" }
  | { spaceId: string; action: "transfer"; successorUid: string };

export type HouseholdMembershipRequest =
  | HouseholdTransferRequest
  | { spaceId: string; action: "listInvites" | "listMembers" }
  | { spaceId: string; action: "createInvite"; role: HouseholdGuestRole }
  | { spaceId: string; action: "revokeInvite"; inviteId: string }
  | { action: "acceptInvite"; code: string }
  | { spaceId: string; action: "changeRole"; memberUid: string; expected: ExpectedMember; role: HouseholdGuestRole }
  | { spaceId: string; action: "removeMember"; memberUid: string; expected: ExpectedMember };

export type HouseholdMembershipResult = z.infer<typeof resultSchema>;

let functions: Functions | undefined;

export async function manageHouseholdMembership(input: HouseholdMembershipRequest) {
  if (!functions) {
    functions = getFunctions(database.app);
    if (USE_FIREBASE_EMULATOR) connectFunctionsEmulator(functions, FIREBASE_EMULATOR_HOST, 5001);
  }
  const call = httpsCallable<HouseholdMembershipRequest, unknown>(functions, "manageHouseholdMembership");
  return resultSchema.parse((await call(input)).data);
}

export async function hasSpaceRefFromServer(uid: string, spaceId: string) {
  return (await getDocFromServer(doc(database, "users", uid, "spaceRefs", spaceId))).exists();
}
