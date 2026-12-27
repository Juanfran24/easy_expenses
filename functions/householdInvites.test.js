const assert = require("node:assert/strict");
const { createHash, randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { manageHousehold } = require("./householdMembership");

assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^127\.0\.0\.1:\d+$/);
const projectId = "demo-easy-expenses-household";
const app = initializeApp({ projectId });
const db = getFirestore(app);
after(() => deleteApp(app));

const now = 1800000000000;
const deadline = 1800604800000;
const space = (id) => db.doc(`spaces/${id}`);
const member = (id, uid) => space(id).collection("members").doc(uid);
const index = (id, uid) => db.doc(`users/${uid}/spaceRefs/${id}`);
const call = (uid, action, fields, time = now) =>
  manageHousehold(db, uid, { action, ...fields }, { now: () => time, displayName: `Nombre ${uid}` });
const create = (spaceId) => call("owner", "createInvite", { spaceId, role: "viewer" });
const accept = (uid, code, time) => call(uid, "acceptInvite", { code, uid: "ignored", displayName: "ignored" }, time);

async function seed(id, type = "household") {
  const batch = db.batch().set(space(id), { type, ownerId: "owner" });
  for (const [uid, role] of [["owner", "owner"], ["editor", "editor"], ["reader", "viewer"]]) {
    batch.set(member(id, uid), { role, joinedAt: Timestamp.fromMillis(now), displayNameSnapshot: uid });
    batch.set(index(id, uid), { role });
  }
  await batch.commit();
}

test("solo el propietario de un Hogar puede emitir y listar códigos sin persistir el texto", async () => {
  const spaceId = `invite-issue-${randomUUID()}`;
  await seed(spaceId);
  const { kind, code, inviteId, expiresAt, role } = await create(spaceId);
  assert.equal(kind, "invite-created");
  assert.equal(role, "viewer");
  assert.match(code, /^[A-Za-z0-9_-]{32}$/);
  assert.equal(inviteId, createHash("sha256").update(code).digest("hex"));
  assert.equal(expiresAt, deadline);
  const stored = await db.doc(`spaceInvites/${inviteId}`).get();
  assert.equal(stored.get("expiresAt").toMillis(), deadline);
  assert.equal(stored.get("issuedBy"), "owner");
  const audit = await space(spaceId).collection("membershipAudit").get();
  assert.equal(audit.size, 1);
  assert.equal(JSON.stringify([stored.data(), ...audit.docs.map((doc) => doc.data())]).includes(code), false);
  assert.deepEqual(await call("owner", "listInvites", { spaceId }), {
    kind: "invites", invites: [{ inviteId, role: "viewer", expiresAt: deadline }],
  });
  for (const uid of ["editor", "reader", "outsider"]) {
    await assert.rejects(call(uid, "createInvite", { spaceId, role: "editor" }), { code: "permission-denied" });
    await assert.rejects(call(uid, "listInvites", { spaceId }), { code: "permission-denied" });
    await assert.rejects(call(uid, "revokeInvite", { spaceId, inviteId }), { code: "permission-denied" });
  }
  await assert.rejects(call("owner", "createInvite", { spaceId, role: "owner" }), { code: "invalid-argument" });
  await seed("invite-personal", "personal");
  await seed("invite-group", "group");
  for (const id of ["invite-personal", "invite-group"]) {
    await assert.rejects(create(id), { code: "permission-denied" });
  }
});

test("dos usuarios no pueden canjear el mismo código y solo el ganador obtiene la pareja", async () => {
  const spaceId = "invite-race";
  await seed(spaceId);
  const { code } = await create(spaceId);
  const uids = ["first", "second"];
  const results = await Promise.allSettled(uids.map((uid) => accept(uid, code)));
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  const winner = uids[results.findIndex((result) => result.status === "fulfilled")];
  const loser = uids.find((uid) => uid !== winner);
  const [membership, ref, losingMembership, losingRef] =
    await db.getAll(member(spaceId, winner), index(spaceId, winner), member(spaceId, loser), index(spaceId, loser));
  assert.equal(membership.get("role"), "viewer");
  assert.equal(membership.get("displayNameSnapshot"), `Nombre ${winner}`);
  assert.equal(ref.get("role"), "viewer");
  assert.equal(losingMembership.exists || losingRef.exists, false);

  await db.batch().update(membership.ref, { role: "editor" }).update(ref.ref, { role: "editor" }).commit();
  assert.deepEqual(await accept(winner, code, deadline), { kind: "joined", spaceId, role: "editor" });
  assert.deepEqual((await membership.ref.get()).get("joinedAt"), membership.get("joinedAt"));
  await call(winner, "leave", { spaceId });
  await assert.rejects(accept(winner, code), { code: "failed-precondition" });
  assert.equal((await membership.ref.get()).exists, false);
  const replacement = await create(spaceId);
  await accept(winner, replacement.code);
  await assert.rejects(accept(winner, code), { code: "failed-precondition" });
});

test("un miembro activo no consume el código y un código pendiente caduca al llegar al límite", async () => {
  const spaceId = "invite-expiry";
  await seed(spaceId);
  const { code, inviteId } = await create(spaceId);
  assert.deepEqual(await accept("editor", code), { kind: "already-member", spaceId, role: "editor" });
  assert.equal((await db.doc(`spaceInvites/${inviteId}`).get()).get("status"), "pending");
  await assert.rejects(accept("late", code, deadline), { code: "failed-precondition" });
  assert.equal((await member(spaceId, "late").get()).exists, false);
  assert.deepEqual(await call("owner", "listInvites", { spaceId }, deadline), { kind: "invites", invites: [] });
});

test("una revocación concurrente con el canje deja un único resultado durable", async () => {
  const spaceId = "invite-revoke-race";
  await seed(spaceId);
  const { code, inviteId } = await create(spaceId);
  const revoke = () => call("owner", "revokeInvite", { spaceId, inviteId });
  const [revoked, accepted] = await Promise.allSettled([revoke(), accept("entrant", code)]);
  assert.notEqual(revoked.status, accepted.status);
  const hasAccess = accepted.status === "fulfilled";
  assert.equal((await member(spaceId, "entrant").get()).exists, hasAccess);
  assert.equal((await index(spaceId, "entrant").get()).exists, hasAccess);
  assert.equal((await db.doc(`spaceInvites/${inviteId}`).get()).get("status"), hasAccess ? "used" : "revoked");
  if (!hasAccess) assert.deepEqual(await revoke(), { kind: "invite-revoked" });
});

test("el propietario nuevo hereda las invitaciones pendientes del Hogar", async () => {
  const spaceId = "invite-transfer";
  await seed(spaceId);
  await seed("invite-other");
  const { code, inviteId } = await create(spaceId);
  await assert.rejects(call("owner", "revokeInvite", { spaceId: "invite-other", inviteId }), { code: "not-found" });
  await call("owner", "transfer", { spaceId, successorUid: "editor" });
  await assert.rejects(call("owner", "listInvites", { spaceId }), { code: "permission-denied" });
  assert.equal((await call("editor", "listInvites", { spaceId })).invites[0].inviteId, inviteId);
  const revoke = () => call("editor", "revokeInvite", { spaceId, inviteId });
  assert.deepEqual(await revoke(), { kind: "invite-revoked" });
  assert.deepEqual(await revoke(), { kind: "invite-revoked" });
  await assert.rejects(accept("entrant", code), { code: "failed-precondition" });
});
