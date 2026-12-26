const { createHash, randomBytes } = require("node:crypto");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const {
  assertAccountWritable, audit, householdRefs, inconsistentMembership, invalidRequest, isDocumentId, isGuestRole,
  isMemberRole, readHouseholdActor,
} = require("./householdAccess");

const VALIDITY_MS = 7 * 24 * 60 * 60 * 1000;
const CODE = /^[A-Za-z0-9_-]{32}$/;
const INVITE_ID = /^[a-f0-9]{64}$/;
const inviteActions = ["createInvite", "listInvites", "revokeInvite", "acceptInvite"];
const hashCode = (code) => createHash("sha256").update(code).digest("hex");
const unavailable = () => new HttpsError("failed-precondition", "El código ya no está disponible.");

async function manageInvite(db, uid, input, { now = Date.now, displayName } = {}) {
  const { action, spaceId, role, inviteId, code } = input;
  const invites = db.collection("spaceInvites");
  if (action === "acceptInvite") {
    if (typeof code !== "string" || !CODE.test(code)) throw invalidRequest();
    return db.runTransaction((tx) => acceptInvite(tx, db, invites.doc(hashCode(code)), uid, displayName, now));
  }
  if (!isDocumentId(spaceId)
      || (action === "createInvite" && !isGuestRole(role))
      || (action === "revokeInvite" && (typeof inviteId !== "string" || !INVITE_ID.test(inviteId)))) {
    throw invalidRequest();
  }
  const refs = householdRefs(db, spaceId);
  return db.runTransaction(async (tx) => {
    await readHouseholdActor(tx, refs, uid, true);
    if (action === "createInvite") {
      const newCode = randomBytes(24).toString("base64url");
      const id = hashCode(newCode);
      const expiresAt = now() + VALIDITY_MS;
      tx.create(invites.doc(id), {
        spaceId, role, issuedBy: uid, status: "pending",
        createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(expiresAt),
      });
      audit(tx, refs.spaceRef, { actorUid: uid, action, inviteId: id, role });
      return { kind: "invite-created", inviteId: id, code: newCode, role, expiresAt };
    }
    if (action === "listInvites") {
      const result = await tx.get(invites.where("spaceId", "==", spaceId).where("status", "==", "pending"));
      const cutoff = now();
      const pending = result.docs.map((doc) => ({
        inviteId: doc.id, role: doc.get("role"), expiresAt: doc.get("expiresAt").toMillis(),
      })).filter((invite) => invite.expiresAt > cutoff);
      pending.sort((a, b) => a.expiresAt - b.expiresAt || a.inviteId.localeCompare(b.inviteId));
      return { kind: "invites", invites: pending };
    }
    const invite = await tx.get(invites.doc(inviteId));
    if (invite.get("spaceId") !== spaceId) throw new HttpsError("not-found", "Esa invitación ya no existe en este espacio.");
    const status = invite.get("status");
    if (status === "revoked") return { kind: "invite-revoked" };
    if (status !== "pending") throw unavailable();
    tx.update(invite.ref, { status: "revoked", revokedAt: FieldValue.serverTimestamp(), revokedBy: uid });
    audit(tx, refs.spaceRef, { actorUid: uid, action, inviteId });
    return { kind: "invite-revoked" };
  });
}

async function acceptInvite(tx, db, inviteRef, uid, displayName, now) {
  await assertAccountWritable(tx, db, uid);
  const invite = await tx.get(inviteRef);
  const spaceId = invite.get("spaceId");
  const status = invite.get("status");
  const role = invite.get("role");
  if (!isDocumentId(spaceId) || !isGuestRole(role)
      || (status !== "pending" && !(status === "used" && invite.get("usedBy") === uid))) {
    throw unavailable();
  }
  const refs = householdRefs(db, spaceId);
  const memberRef = refs.members.doc(uid);
  const indexRef = refs.indexFor(uid);
  const [space, member, index] = await tx.getAll(refs.spaceRef, memberRef, indexRef);
  const ownerId = space.get("ownerId");
  if (space.get("type") !== "household" || space.get("deletionPending") || !isDocumentId(ownerId)) throw unavailable();
  const currentRole = member.get("role");
  if ((member.exists || index.exists)
      && (!isMemberRole(currentRole) || currentRole !== index.get("role") || (ownerId === uid) !== (currentRole === "owner"))) {
    throw inconsistentMembership();
  }
  const [owner, ownerIndex] = ownerId === uid
    ? [member, index]
    : await tx.getAll(refs.members.doc(ownerId), refs.indexFor(ownerId));
  if (owner.get("role") !== "owner" || ownerIndex.get("role") !== "owner") throw inconsistentMembership();

  if (status === "used") {
    const joinedAt = member.get("joinedAt");
    if (!(joinedAt instanceof Timestamp) || !joinedAt.isEqual(invite.get("usedAt"))) throw unavailable();
    return { kind: "joined", spaceId, role: currentRole };
  }
  if (invite.get("expiresAt").toMillis() <= now()) throw unavailable();
  if (member.exists) return { kind: "already-member", spaceId, role: currentRole };
  const issuer = invite.get("issuedBy");
  if (!isDocumentId(issuer)) throw unavailable();
  await assertAccountWritable(tx, db, issuer);
  const joinedAt = FieldValue.serverTimestamp();
  tx.create(memberRef, { role, joinedAt, displayNameSnapshot: displayName?.trim().slice(0, 120) || "Miembro del espacio", invitedBy: invite.get("issuedBy") });
  tx.create(indexRef, { role });
  tx.update(inviteRef, { status: "used", usedBy: uid, usedAt: joinedAt });
  audit(tx, refs.spaceRef, { actorUid: uid, action: "acceptInvite", inviteId: invite.id, role });
  return { kind: "joined", spaceId, role };
}

module.exports = { inviteActions, manageInvite };
