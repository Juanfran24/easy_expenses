const { FieldPath, Timestamp } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const {
  audit, householdRefs, inconsistentMembership, invalidRequest, isDocumentId, isGuestRole, isMemberRole, readHouseholdActor,
} = require("./householdAccess");

const memberActions = ["listMembers", "changeRole", "removeMember"];
const toWire = (timestamp) => ({ seconds: timestamp.seconds, nanoseconds: timestamp.nanoseconds });
const isWireTimestamp = (value) => Number.isSafeInteger(value?.seconds)
  && Number.isInteger(value?.nanoseconds) && value.nanoseconds >= 0 && value.nanoseconds < 1e9;
const matches = (timestamp, wire) =>
  timestamp instanceof Timestamp && timestamp.seconds === wire.seconds && timestamp.nanoseconds === wire.nanoseconds;
const stale = () => new HttpsError("failed-precondition", "La membresía cambió. Actualiza la lista y vuelve a confirmar.");

async function manageMembers(db, uid, input) {
  const { action, spaceId, memberUid, expected, role } = input;
  const listing = action === "listMembers";
  if (!isDocumentId(spaceId)
      || (!listing && (!isDocumentId(memberUid) || !isGuestRole(expected?.role)
        || !isWireTimestamp(expected.joinedAt) || !isWireTimestamp(expected.version)))
      || (action === "changeRole" && !isGuestRole(role))) {
    throw invalidRequest();
  }
  const refs = householdRefs(db, spaceId);
  return db.runTransaction(async (tx) => {
    const { space } = await readHouseholdActor(tx, refs, uid, !listing);
    if (listing) {
      const memberships = await tx.get(refs.members.orderBy("joinedAt").orderBy(FieldPath.documentId()));
      const members = memberships.docs.map((member) => {
        const currentRole = member.get("role");
        const joinedAt = member.get("joinedAt");
        const name = member.get("displayNameSnapshot");
        if (!isMemberRole(currentRole) || !(joinedAt instanceof Timestamp)) throw inconsistentMembership();
        return {
          uid: member.id, name: typeof name === "string" && name.trim() ? name : "Miembro del espacio",
          role: currentRole, joinedAt: toWire(joinedAt), version: toWire(member.updateTime),
        };
      });
      return { kind: "members", members };
    }
    if (space.get("ownerId") === memberUid) throw stale();
    const [member, index] = await tx.getAll(refs.members.doc(memberUid), refs.indexFor(memberUid));
    const currentRole = member.get("role");
    if (currentRole !== expected.role || !matches(member.get("joinedAt"), expected.joinedAt)
        || !matches(member.updateTime, expected.version)) throw stale();
    if (index.get("role") !== currentRole) throw inconsistentMembership();
    if (action === "removeMember") {
      tx.delete(member.ref);
      tx.delete(index.ref);
      audit(tx, refs.spaceRef, { actorUid: uid, action, memberUid, previousRole: currentRole });
      return { kind: "member-removed" };
    }
    if (role !== currentRole) {
      tx.update(member.ref, { role });
      tx.update(index.ref, { role });
      audit(tx, refs.spaceRef, { actorUid: uid, action, memberUid, previousRole: currentRole, role });
    }
    return { kind: "role-changed" };
  });
}

module.exports = { memberActions, manageMembers };
