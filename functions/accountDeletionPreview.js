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
  const invites = db.collection("spaceInvites").select("spaceId");
  const [owned, index, joined, issued, ...legacyCounts] = await Promise.all([
    tx.get(db.collection("spaces").where("ownerId", "==", uid).select(...fields)),
    tx.get(db.collection("users").doc(uid).collection("spaceRefs").select()),
    tx.get(invites.where("usedBy", "==", uid)),
    tx.get(invites.where("issuedBy", "==", uid).where("status", "==", "used")),
    ...legacyCollections.map((name) => tx.get(db.collection(name).where("userId", "==", uid).count())),
  ]);

  // Members encode the UID only in the document ID, which a group query cannot filter. Every membership
  // starts by owning the space or using an invite, and only a used invite lets an owner hand it over, so
  // these records find it even without spaceRefs or a root. The worker scans once for any other leftover.
  const related = new Map(owned.docs.map((space) => [space.id, space]));
  const candidateIds = [...new Set([
    ...index.docs.map((ref) => ref.id),
    ...[...joined.docs, ...issued.docs].map((invite) => invite.get("spaceId")),
  ])].filter((id) => !related.has(id));
  for (let offset = 0; offset < candidateIds.length; offset += 200) {
    const members = await tx.getAll(...candidateIds.slice(offset, offset + 200)
      .map((id) => db.collection("spaces").doc(id).collection("members").doc(uid)));
    const memberSpaces = members.filter((member) => member.exists).map((member) => member.ref.parent.parent);
    if (!memberSpaces.length) continue;
    for (const space of await tx.getAll(...memberSpaces, { fieldMask: fields })) {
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
