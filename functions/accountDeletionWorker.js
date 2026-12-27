const { createHmac, randomUUID } = require("node:crypto");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { legacyCollections } = require("./accountDeletionPreview");

const batchSize = 100;
const leaseMs = 10 * 60_000; // Must outlast one worker invocation.
// The completed job blocks previously issued ID tokens (24 h would suffice) and is also the restore
// register: after restoring a Firestore backup (30-day retention), every UID listed here must be deleted
// again before reopening access. 37 days = backup retention + 7-day margin.
const completedJobRetentionMs = 37 * 24 * 60 * 60_000;
// Completed receipts stay queryable for 90 days; a Firestore TTL policy on expiresAt removes them.
const receiptRetentionMs = 90 * 24 * 60 * 60_000;
const deletedAuthor = "deleted-account";
const authorCollections = ["accounts", "categories", "transactions", "bills", "budgets", "goals",
  "goalContributions", "recurringRules"];

class DeletionNeedsReview extends Error {}

async function changeMatchingDocs(db, query, change) {
  for (;;) {
    const count = await db.runTransaction(async (tx) => {
      const docs = await tx.get(query.limit(batchSize));
      for (const doc of docs.docs) change(tx, doc);
      return docs.size;
    });
    if (count < batchSize) return;
  }
}

async function deleteConfirmedSpace(db, jobRef, uid, spaceId, listField, type) {
  const spaceRef = db.collection("spaces").doc(spaceId);
  async function checkSpace(tx) {
    const [space, members] = await Promise.all([
      tx.get(spaceRef), tx.get(spaceRef.collection("members")),
    ]);
    if (space.get("ownerId") !== uid || space.get("type") !== type || space.get("deletionPending") !== true
        || !members.empty) {
      throw new DeletionNeedsReview();
    }
  }
  await db.runTransaction(checkSpace, { readOnly: true });
  if (type === "household") {
    await changeMatchingDocs(db, db.collection("spaceInvites").where("spaceId", "==", spaceId),
      (tx, doc) => tx.delete(doc.ref));
  }
  // Keep the root and its closing marker until all descendants are gone.
  // A root freed by a partial recursiveDelete could be reused before a retry.
  for (const collection of await spaceRef.listCollections()) {
    await db.recursiveDelete(collection);
  }
  await db.runTransaction(async (tx) => {
    await checkSpace(tx);
    tx.delete(spaceRef);
    tx.update(jobRef, { [listField]: FieldValue.arrayRemove(spaceId) });
  });
}

// Acceptance removed every known membership and blocks new ones. Only a full scan finds one that no owner,
// spaceRefs or invite record points to, so it runs once per deletion instead of on every preview.
async function assertNoMembershipLeft(db, jobRef, uid) {
  const members = await db.collectionGroup("members").select().get();
  if (members.docs.some((member) => member.id === uid)) throw new DeletionNeedsReview();
  await jobRef.update({ membershipsChecked: true });
}

async function removeSharedIdentity(db, jobRef, uid, aliasSalt, runId) {
  // Search by person: an actor can leave a Hogar before requesting deletion, and a retry only finds what is left.
  // Each pair needs a collection group index in firestore.indexes.json; the emulator does not require it.
  const replace = (name, field, valueFor) => changeMatchingDocs(db, db.collectionGroup(name).where(field, "==", uid),
    (tx, doc) => tx.update(doc.ref, {
      [field]: valueFor(doc),
      // Phones ask for the transactions changed since their last sync.
      ...(name === "transactions" ? { updatedAt: FieldValue.serverTimestamp() } : {}),
    }));
  for (const name of authorCollections) await replace(name, "createdBy", () => deletedAuthor);
  await replace("transactions", "updatedBy", () => deletedAuthor);
  // Keep the accounting relationship without linking the payer across Hogares.
  await replace("transactions", "paidByMemberId", (doc) =>
    `deleted-member-${createHmac("sha256", aliasSalt).update(doc.ref.parent.parent.id).digest("hex")}`);
  await replace("members", "invitedBy", () => FieldValue.delete());
  for (const field of ["actorUid", "memberUid"]) await replace("membershipAudit", field, () => FieldValue.delete());
  for (const field of ["issuedBy", "revokedBy", "usedBy"]) {
    await changeMatchingDocs(db, db.collection("spaceInvites").where(field, "==", uid), (tx, doc) => {
      const changes = { [field]: FieldValue.delete() };
      if (field === "issuedBy" && doc.get("status") === "pending") {
        changes.status = "revoked";
        changes.revokedAt = FieldValue.serverTimestamp();
      }
      tx.update(doc.ref, changes);
    });
  }
  if ((await jobRef.get()).get("runId") !== runId) throw new Error("La solicitud cambió de trabajador.");
}

async function processAccountDeletion(db, auth, uid, { resumeReview = false } = {}) {
  const jobRef = db.collection("accountDeletions").doc(uid);
  const runId = randomUUID();
  const job = await db.runTransaction(async (tx) => {
    const snapshot = await tx.get(jobRef);
    const stage = snapshot.get("stage");
    if (!snapshot.exists || stage === "completed" || (stage === "review" && !resumeReview)) return null;
    if (snapshot.get("leaseUntil")?.toMillis() > Date.now()) throw new Error("La solicitud ya está en ejecución.");
    tx.update(jobRef, { runId, leaseUntil: Timestamp.fromMillis(Date.now() + leaseMs) });
    if (stage === "review") {
      tx.update(db.collection("accountDeletionReceipts").doc(snapshot.get("receiptHash")), { status: "pending" });
    }
    return snapshot.data();
  });
  if (!job) return;

  const receipt = db.collection("accountDeletionReceipts").doc(job.receiptHash);
  try {
    if (job.stage !== "auth") {
      if (!job.membershipsChecked) await assertNoMembershipLeft(db, jobRef, uid);
      for (const spaceId of job.personalIds) {
        await deleteConfirmedSpace(db, jobRef, uid, spaceId, "personalIds", "personal");
      }
      for (const spaceId of job.closingIds) {
        await deleteConfirmedSpace(db, jobRef, uid, spaceId, "closingIds", "household");
      }
      for (const name of legacyCollections) {
        await changeMatchingDocs(db, db.collection(name).where("userId", "==", uid), (tx, doc) => tx.delete(doc.ref));
      }
      await removeSharedIdentity(db, jobRef, uid, job.aliasSalt, runId);
      await db.recursiveDelete(db.collection("users").doc(uid));
      await db.collection("cutoverFlags").doc(uid).delete();
      await jobRef.update({ stage: "auth" });
    }
    try {
      await auth.deleteUser(uid);
    } catch (error) {
      if (error.code !== "auth/user-not-found") throw error;
    }
    const batch = db.batch();
    // Previously issued ID tokens may still reach Firestore after Auth deletion.
    batch.set(jobRef, {
      stage: "completed", receiptHash: job.receiptHash,
      expiresAt: Timestamp.fromMillis(Date.now() + completedJobRetentionMs),
    });
    batch.update(receipt, {
      status: "completed", completedAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + receiptRetentionMs),
    });
    await batch.commit();
  } catch (error) {
    await db.runTransaction(async (tx) => {
      if ((await tx.get(jobRef)).get("runId") !== runId) return;
      if (error instanceof DeletionNeedsReview) {
        tx.update(jobRef, { stage: "review" });
        tx.update(receipt, { status: "review" });
      }
      tx.update(jobRef, { leaseUntil: FieldValue.delete(), runId: FieldValue.delete() });
    });
    if (!(error instanceof DeletionNeedsReview)) throw error;
  }
}

module.exports = { processAccountDeletion };
