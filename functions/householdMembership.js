const { Buffer } = require("node:buffer");
const { FieldPath, FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");

const isDocumentId = (value) =>
  typeof value === "string" && value.length > 0 && value !== "." && value !== ".."
  && !value.includes("/") && Buffer.byteLength(value) <= 1500 && !/^__.*__$/s.test(value);

const isMemberRole = (role) => role === "owner" || role === "editor" || role === "viewer";

async function manageHousehold(db, uid, input) {
  if (!uid) throw new HttpsError("unauthenticated", "Inicia sesión para gestionar tu Hogar.");
  if (!input || !isDocumentId(input.spaceId) || !["preview", "transfer", "leave"].includes(input.action)
      || (input.action === "transfer" && !isDocumentId(input.successorUid))) {
    throw new HttpsError("invalid-argument", "La solicitud de gestión de Hogar no es válida.");
  }

  const { action, spaceId, successorUid } = input;
  const spaceRef = db.collection("spaces").doc(spaceId);
  const members = spaceRef.collection("members");
  const actorRef = members.doc(uid);
  const indexFor = (memberUid) => db.collection("users").doc(memberUid).collection("spaceRefs").doc(spaceId);

  return db.runTransaction(async (tx) => {
    const [space, actor, actorIndex] = await tx.getAll(spaceRef, actorRef, indexFor(uid));
    const actorRole = actor.get("role");
    if (space.get("type") !== "household" || !isMemberRole(actorRole)) {
      throw new HttpsError("permission-denied", "No tienes acceso a este Hogar.");
    }

    const isOwner = space.get("ownerId") === uid;
    if (isOwner !== (actorRole === "owner") || actorIndex.get("role") !== actorRole) {
      throw inconsistentMembership();
    }

    if (action === "leave") {
      if (isOwner) {
        throw new HttpsError("failed-precondition", "Primero debes transferir la propiedad del Hogar.");
      }
      // Confirm that the remaining owner is still represented by an active membership.
      const ownerId = space.get("ownerId");
      if (!isDocumentId(ownerId)) throw inconsistentMembership();
      const owner = await tx.get(members.doc(ownerId));
      if (owner.get("role") !== "owner") throw inconsistentMembership();
      tx.delete(actorRef);
      tx.delete(actorIndex.ref);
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
    tx.update(actorRef, { role: "editor" });
    tx.update(actorIndex.ref, { role: "editor" });
    tx.update(successor.ref, { role: "owner" });
    tx.update(successorIndex.ref, { role: "owner" });
    return { kind: "transferred", ownerId: successor.id };
  });
}

function inconsistentMembership() {
  return new HttpsError("failed-precondition", "La membresía del Hogar necesita revisión.");
}

module.exports = { manageHousehold };
