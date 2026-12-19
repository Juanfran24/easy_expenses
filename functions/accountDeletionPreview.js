const { Buffer } = require("node:buffer");
const { createHash } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { isDocumentId, isMemberRole } = require("./householdAccess");

const legacyCollections = ["transactions", "payments", "categories"];

function inconsistentSpace() {
  return new HttpsError("failed-precondition", "La propiedad o membresía de un espacio necesita revisión.");
}

function compareIds(left, right) {
  return Buffer.compare(Buffer.from(left), Buffer.from(right));
}

function oldestMember(members) {
  return members.sort((left, right) => {
    const a = left.get("joinedAt");
    const b = right.get("joinedAt");
    return a.seconds - b.seconds || a.nanoseconds - b.nanoseconds || compareIds(left.id, right.id);
  })[0];
}

async function readDeletionInventory(tx, db, uid) {
  const fields = ["type", "ownerId", "name", "deletionPending"];
  const [owned, memberships, ...legacyCounts] = await Promise.all([
    tx.get(db.collection("spaces").where("ownerId", "==", uid).select(...fields)),
    tx.get(db.collectionGroup("members").select()),
    ...legacyCollections.map((name) => tx.get(db.collection(name).where("userId", "==", uid).count())),
  ]);

  // Historical members encode the UID only in the document ID. Scan projected
  // paths so a membership with neither spaceRefs nor a root remains detectable.
  const related = new Map(owned.docs.map((space) => [space.id, space]));
  const memberSpaces = memberships.docs
    .filter((member) => member.id === uid && /^spaces\/[^/]+\/members\/[^/]+$/.test(member.ref.path))
    .map((member) => member.ref.parent.parent)
    .filter((space) => !related.has(space.id));
  for (let offset = 0; offset < memberSpaces.length; offset += 200) {
    const page = await tx.getAll(...memberSpaces.slice(offset, offset + 200), { fieldMask: fields });
    for (const space of page) {
      if (!space.exists) throw inconsistentSpace();
      related.set(space.id, space);
    }
  }

  const personalIds = [];
  const households = [];
  for (const space of [...related.values()].sort((left, right) => compareIds(left.id, right.id))) {
    if (space.get("deletionPending")) throw inconsistentSpace();
    const ownerId = space.get("ownerId");
    const members = await tx.get(space.ref.collection("members"));
    const owner = members.docs.find((member) => member.id === ownerId);
    if (owner?.get("role") !== "owner" || members.docs.some((member) =>
      !isMemberRole(member.get("role")) || (member.id !== ownerId && member.get("role") === "owner")
    )) throw inconsistentSpace();

    if (space.get("type") === "personal") {
      if (ownerId !== uid || members.size !== 1) throw inconsistentSpace();
      personalIds.push(space.id);
      continue;
    }
    if (space.get("type") !== "household") throw inconsistentSpace();

    const name = space.get("name");
    if (typeof name !== "string" || !name.trim()) throw inconsistentSpace();
    const household = { spaceId: space.id, name };
    if (ownerId !== uid) {
      households.push({ ...household, action: "leave" });
      continue;
    }

    const candidates = members.docs.filter((member) => member.id !== uid);
    if (!candidates.length) {
      households.push({ ...household, action: "close" });
      continue;
    }
    if (candidates.some((member) => !(member.get("joinedAt") instanceof Timestamp))) throw inconsistentSpace();
    const nextOwner = oldestMember(candidates);
    const successorName = nextOwner.get("displayNameSnapshot");
    if (typeof successorName !== "string" || !successorName.trim()) throw inconsistentSpace();
    households.push({ ...household, action: "transfer", successor: { uid: nextOwner.id, name: successorName } });
  }

  const legacyCount = legacyCounts.reduce((total, count) => total + count.data().count, 0);
  const confirmation = createHash("sha256")
    .update(JSON.stringify([uid, personalIds, legacyCounts.map((count) => count.data().count), households]))
    .digest("hex");

  return { personalIds, preview: { personalCount: personalIds.length, legacyCount, households, confirmation } };
}

async function previewAccountDeletion(db, uid) {
  if (!isDocumentId(uid)) throw new HttpsError("unauthenticated", "Inicia sesión para consultar tu cuenta.");
  const { preview } = await db.runTransaction((tx) => readDeletionInventory(tx, db, uid), { readOnly: true });
  return preview;
}

async function previewDeletionForClient(db, uid) {
  return db.runTransaction(async (tx) => {
    const { personalIds, preview } = await readDeletionInventory(tx, db, uid);
    const occurrences = await Promise.all(personalIds.map((id) =>
      tx.get(db.collection("spaces").doc(id).collection("billOccurrences").select("notificationIds"))
    ));
    const notificationIds = new Set();
    for (const snapshot of occurrences) {
      for (const occurrence of snapshot.docs) {
        const ids = occurrence.get("notificationIds");
        if (Array.isArray(ids)) for (const id of ids) if (typeof id === "string") notificationIds.add(id);
      }
    }
    return { ...preview, personalIds, notificationIds: [...notificationIds] };
  }, { readOnly: true });
}

module.exports = { legacyCollections, previewAccountDeletion, previewDeletionForClient, readDeletionInventory };
