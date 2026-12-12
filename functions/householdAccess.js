const { Buffer } = require("node:buffer");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");

const isDocumentId = (value) =>
  typeof value === "string" && value.length > 0 && value !== "." && value !== ".."
  && !value.includes("/") && Buffer.byteLength(value) <= 1500 && !/^__.*__$/s.test(value);

const isGuestRole = (role) => role === "editor" || role === "viewer";
const isMemberRole = (role) => role === "owner" || isGuestRole(role);
const invalidRequest = () => new HttpsError("invalid-argument", "La solicitud de gestión de Hogar no es válida.");
const inconsistentMembership = () => new HttpsError("failed-precondition", "La membresía del Hogar necesita revisión.");

function householdRefs(db, spaceId) {
  const spaceRef = db.collection("spaces").doc(spaceId);
  return {
    spaceRef,
    members: spaceRef.collection("members"),
    indexFor: (uid) => db.collection("users").doc(uid).collection("spaceRefs").doc(spaceId),
  };
}

async function readHouseholdActor(tx, refs, uid, ownerOnly = false) {
  await assertAccountWritable(tx, refs.spaceRef.firestore, uid);
  const [space, actor, actorIndex] = await tx.getAll(refs.spaceRef, refs.members.doc(uid), refs.indexFor(uid));
  const actorRole = actor.get("role");
  if (space.get("type") !== "household" || space.get("deletionPending") || !isMemberRole(actorRole)) {
    throw new HttpsError("permission-denied", "No tienes acceso a este Hogar.");
  }
  const isOwner = space.get("ownerId") === uid;
  if (isOwner !== (actorRole === "owner") || actorIndex.get("role") !== actorRole) {
    throw inconsistentMembership();
  }
  if (ownerOnly && !isOwner) {
    throw new HttpsError("permission-denied", "Solo el propietario puede gestionar el Hogar.");
  }
  return { space, actor, actorIndex, isOwner };
}

function audit(tx, spaceRef, entry) {
  tx.create(spaceRef.collection("membershipAudit").doc(), { ...entry, at: FieldValue.serverTimestamp() });
}

async function assertAccountWritable(tx, db, uid) {
  const deletion = await tx.get(db.collection("accountDeletions").doc(uid));
  if (deletion.exists) throw new HttpsError("failed-precondition", "La eliminación de esta cuenta ya se solicitó.");
}

module.exports = { assertAccountWritable, audit, householdRefs, inconsistentMembership, invalidRequest, isDocumentId, isGuestRole, isMemberRole, readHouseholdActor };
