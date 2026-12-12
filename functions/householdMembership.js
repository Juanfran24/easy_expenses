const { FieldPath, FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { audit, householdRefs, inconsistentMembership, invalidRequest, isDocumentId, readHouseholdActor } = require("./householdAccess");
const { inviteActions, manageInvite } = require("./householdInvites");
const { memberActions, manageMembers } = require("./householdMembers");
const { createHousehold } = require("./householdCreation");

async function manageHousehold(db, uid, input, context) {
  if (!uid) throw new HttpsError("unauthenticated", "Inicia sesión para gestionar tu Hogar.");
  if (input?.action === "createHousehold") return createHousehold(db, uid, input, context);
  if (inviteActions.includes(input?.action)) return manageInvite(db, uid, input, context);
  if (memberActions.includes(input?.action)) return manageMembers(db, uid, input);
  if (!input || !isDocumentId(input.spaceId) || !["preview", "transfer", "leave"].includes(input.action)
      || (input.action === "transfer" && !isDocumentId(input.successorUid))) {
    throw invalidRequest();
  }

  const { action, spaceId, successorUid } = input;
  const refs = householdRefs(db, spaceId);
  const { spaceRef, members, indexFor } = refs;

  return db.runTransaction(async (tx) => {
    const { space, actor, actorIndex, isOwner } = await readHouseholdActor(tx, refs, uid);

    if (action === "leave") {
      if (isOwner) {
        throw new HttpsError("failed-precondition", "Primero debes transferir la propiedad del Hogar.");
      }
      // Confirm that the remaining owner is still represented by an active membership.
      const ownerId = space.get("ownerId");
      if (!isDocumentId(ownerId)) throw inconsistentMembership();
      const owner = await tx.get(members.doc(ownerId));
      if (owner.get("role") !== "owner") throw inconsistentMembership();
      tx.delete(actor.ref);
      tx.delete(actorIndex.ref);
      audit(tx, spaceRef, { actorUid: uid, action, memberUid: uid });
      return { kind: "left" };
    }

    if (!isOwner) {
      throw new HttpsError("permission-denied", "Solo el propietario puede transferir el Hogar.");
    }

    const oldestMembers = await tx.get(members.orderBy("joinedAt").orderBy(FieldPath.documentId()).limit(2));
    const successor = oldestMembers.docs.find((doc) => doc.id !== uid);
    if (!successor) return { kind: "no-successor" };

    const role = successor.get("role");
    const name = successor.get("displayNameSnapshot");
    const successorIndex = await tx.get(indexFor(successor.id));
    if ((role !== "editor" && role !== "viewer") || successorIndex.get("role") !== role
        || typeof name !== "string" || !name.trim()) {
      throw inconsistentMembership();
    }

    if (action === "preview" || successor.id !== successorUid) {
      return { kind: "candidate", uid: successor.id, name };
    }

    tx.update(spaceRef, { ownerId: successor.id, updatedAt: FieldValue.serverTimestamp() });
    tx.update(actor.ref, { role: "editor" });
    tx.update(actorIndex.ref, { role: "editor" });
    tx.update(successor.ref, { role: "owner" });
    tx.update(successorIndex.ref, { role: "owner" });
    audit(tx, spaceRef, { actorUid: uid, action, memberUid: successor.id, role: "owner" });
    return { kind: "transferred", ownerId: successor.id };
  });
}

module.exports = { manageHousehold };
