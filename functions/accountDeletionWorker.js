const { createHmac, randomUUID } = require("node:crypto");
const { FieldPath, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { legacyCollections } = require("./accountDeletionPreview");

const batchSize = 100;
const householdPageSize = 10;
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

async function removeHouseholdIdentity(db, space, uid, aliasSalt) {
  for (const name of authorCollections) {
    await changeMatchingDocs(db, space.collection(name).where("createdBy", "==", uid),
      (tx, doc) => tx.update(doc.ref, { createdBy: deletedAuthor }));
  }
  await changeMatchingDocs(db, space.collection("transactions").where("updatedBy", "==", uid),
    (tx, doc) => tx.update(doc.ref, { updatedBy: deletedAuthor }));
  // Keep the accounting relationship without linking the payer across Hogares.
  const payerAlias = `deleted-member-${createHmac("sha256", aliasSalt).update(space.id).digest("hex")}`;
  await changeMatchingDocs(db, space.collection("transactions").where("paidByMemberId", "==", uid),
    (tx, doc) => tx.update(doc.ref, { paidByMemberId: payerAlias }));
  await changeMatchingDocs(db, space.collection("members").where("invitedBy", "==", uid),
    (tx, doc) => tx.update(doc.ref, { invitedBy: FieldValue.delete() }));
  for (const field of ["actorUid", "memberUid"]) {
    await changeMatchingDocs(db, space.collection("membershipAudit").where(field, "==", uid),
      (tx, doc) => tx.update(doc.ref, { [field]: FieldValue.delete() }));
  }
}

async function removeSharedIdentity(db, jobRef, uid, job, runId) {
  // Include past memberships: an actor can leave before requesting deletion.
  const households = db.collection("spaces").where("type", "==", "household")
    .orderBy(FieldPath.documentId()).select().limit(householdPageSize);
  let cursor = job.lastScrubbedHouseholdId;
  for (;;) {
    const page = await (cursor ? households.startAfter(cursor) : households).get();
    for (const space of page.docs) {
      await removeHouseholdIdentity(db, space.ref, uid, job.aliasSalt);
      await db.runTransaction(async (tx) => {
        if ((await tx.get(jobRef)).get("runId") !== runId) {
          throw new Error("La solicitud cambió de trabajador.");
        }
        tx.update(jobRef, { lastScrubbedHouseholdId: space.id });
      });
      cursor = space.id;
    }
    if (page.size < householdPageSize) break;
  }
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
      for (const spaceId of job.personalIds) {
        await deleteConfirmedSpace(db, jobRef, uid, spaceId, "personalIds", "personal");
      }
      for (const spaceId of job.closingIds) {
        await deleteConfirmedSpace(db, jobRef, uid, spaceId, "closingIds", "household");
      }
      for (const name of legacyCollections) {
        await changeMatchingDocs(db, db.collection(name).where("userId", "==", uid), (tx, doc) => tx.delete(doc.ref));
      }
      await removeSharedIdentity(db, jobRef, uid, job, runId);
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
