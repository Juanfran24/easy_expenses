const { createHash, randomBytes } = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { householdRefs, isDocumentId } = require("./householdAccess");
const { previewDeletionForClient, readDeletionInventory } = require("./accountDeletionPreview");

const hexToken = /^[a-f0-9]{64}$/;
const recentAuthSeconds = 5 * 60;

function isToken(value) {
  return typeof value === "string" && value.length === 64 && hexToken.test(value);
}

function receiptRef(db, receipt) {
  if (!isToken(receipt)) throw new HttpsError("invalid-argument", "El comprobante no es válido.");
  const hash = createHash("sha256").update(receipt).digest("hex");
  return db.collection("accountDeletionReceipts").doc(hash);
}

async function acceptDeletion(db, uid, data, authTime, proof) {
  const age = Math.floor(Date.now() / 1000) - authTime;
  if (!Number.isSafeInteger(authTime) || age < 0 || age > recentAuthSeconds) {
    throw new HttpsError("unauthenticated", "Vuelve a autenticarte para confirmar la eliminación.");
  }
  if (!isToken(data.confirmation)) throw new HttpsError("invalid-argument", "Falta una confirmación válida.");

  const receipt = receiptRef(db, data.receipt);
  const jobRef = db.collection("accountDeletions").doc(uid);
  return db.runTransaction(async (tx) => {
    await proof?.validate(tx);
    const job = await tx.get(jobRef);
    if (job.exists) {
      if (job.get("receiptHash") !== receipt.id) {
        throw new HttpsError("already-exists", "Ya hay una solicitud de eliminación para esta cuenta.");
      }
      const status = (await tx.get(receipt)).get("status");
      proof?.consume(tx);
      return { status };
    }

    const { personalIds, preview } = await readDeletionInventory(tx, db, uid);
    if (data.confirmation !== preview.confirmation) {
      throw new HttpsError("failed-precondition", "Tus datos cambiaron. Revisa la vista previa y vuelve a confirmar.");
    }
    proof?.consume(tx);

    const closingIds = [];
    const now = FieldValue.serverTimestamp();
    for (const spaceId of personalIds) {
      const { spaceRef, members, indexFor } = householdRefs(db, spaceId);
      tx.update(spaceRef, { deletionPending: true });
      tx.delete(members.doc(uid));
      tx.delete(indexFor(uid));
    }
    for (const { spaceId, action, successor } of preview.households) {
      const { spaceRef, members, indexFor } = householdRefs(db, spaceId);
      if (action === "close") {
        closingIds.push(spaceId);
        tx.update(spaceRef, { deletionPending: true, updatedAt: now });
      }
      if (action === "transfer") {
        tx.update(spaceRef, { ownerId: successor.uid, updatedAt: now });
        tx.update(members.doc(successor.uid), { role: "owner" });
        tx.set(indexFor(successor.uid), { role: "owner" }, { merge: true });
      }
      tx.delete(members.doc(uid));
      tx.delete(indexFor(uid));
    }
    tx.create(jobRef, {
      receiptHash: receipt.id, personalIds, closingIds, createdAt: now,
      aliasSalt: randomBytes(32).toString("hex"),
    });
    tx.create(receipt, { status: "pending", createdAt: now });
    return { status: "pending" };
  });
}

async function manageAccountDeletion(db, { auth, data }) {
  if (data?.action === "status") {
    const receipt = await receiptRef(db, data.receipt).get();
    // TTL deletion is not immediate: treat an expired receipt as already removed.
    if (!receipt.exists || receipt.get("expiresAt")?.toMillis() <= Date.now()) {
      throw new HttpsError("not-found", "No se encontró ese comprobante.");
    }
    return { status: receipt.get("status") };
  }
  if (!isDocumentId(auth?.uid)) throw new HttpsError("unauthenticated", "Inicia sesión para gestionar tu cuenta.");
  if (data?.action === "preview") {
    return { ...await previewDeletionForClient(db, auth.uid), receipt: randomBytes(32).toString("hex") };
  }
  if (data?.action === "request") return acceptDeletion(db, auth.uid, data, auth.token?.auth_time);
  throw new HttpsError("invalid-argument", "La acción de eliminación no es válida.");
}

module.exports = { acceptDeletion, isToken, manageAccountDeletion };
