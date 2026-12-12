const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { manageHousehold } = require("./householdMembership");

assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^127\.0\.0\.1:\d+$/);
const app = initializeApp({ projectId: "demo-easy-expenses-household" });
const db = getFirestore(app);
after(() => deleteApp(app));

const space = (id) => db.doc(`spaces/${id}`);
const member = (id, uid) => space(id).collection("members").doc(uid);
const ref = (id, uid) => db.doc(`users/${uid}/spaceRefs/${id}`);
const call = (spaceId, action, uid = "owner", fields) => manageHousehold(db, uid, { action, spaceId, ...fields });
const timestamp = (value) => ({ seconds: value.seconds, nanoseconds: value.nanoseconds });

async function seed(id) {
  const batch = db.batch().set(space(id), { type: "household", ownerId: "owner" });
  for (const [uid, role, seconds] of [["owner", "owner", 100], ["guest", "editor", 200], ["reader", "viewer", 300]]) {
    batch.set(member(id, uid), { role, joinedAt: new Timestamp(seconds, 123000), displayNameSnapshot: uid, invitedBy: "owner" });
    batch.set(ref(id, uid), { role });
  }
  batch.set(space(id).collection("transactions").doc("entry"), { createdBy: "guest", amountMinor: 1200 });
  await batch.commit();
}

async function confirmation(id, uid = "guest") {
  const { role, joinedAt, version } = (await call(id, "listMembers")).members.find((row) => row.uid === uid);
  return { memberUid: uid, expected: { role, joinedAt, version } };
}

test("solo miembros activos listan roles y solo el propietario puede cambiarlos", async () => {
  const id = "members-roles";
  await seed(id);
  const { members } = await call(id, "listMembers", "reader");
  assert.deepEqual(members.map(({ uid, name, role }) => [uid, name, role]), [
    ["owner", "owner", "owner"], ["guest", "guest", "editor"], ["reader", "reader", "viewer"],
  ]);
  await assert.rejects(call(id, "listMembers", "outsider"), { code: "permission-denied" });
  const fields = await confirmation(id);
  await assert.rejects(call(id, "changeRole", "guest", { ...fields, role: "viewer" }), { code: "permission-denied" });
  await assert.rejects(call(id, "changeRole", "owner", { ...fields, role: "owner" }), { code: "invalid-argument" });
  await assert.rejects(call(id, "removeMember", "owner", { ...fields, memberUid: "owner" }), { code: "failed-precondition" });
  assert.deepEqual(await call(id, "changeRole", "owner", { ...fields, role: "viewer" }), { kind: "role-changed" });
  const [guest, guestRef] = await db.getAll(member(id, "guest"), ref(id, "guest"));
  assert.equal(guest.get("role"), "viewer");
  assert.equal(guestRef.get("role"), "viewer");
  assert.deepEqual(timestamp(guest.get("joinedAt")), { seconds: 200, nanoseconds: 123000 });
  assert.equal(guest.get("invitedBy"), "owner");
  await assert.rejects(call(id, "removeMember", "owner", fields), { code: "failed-precondition" });
  await call(id, "changeRole", "owner", { ...await confirmation(id), role: "editor" });
  await assert.rejects(call(id, "removeMember", "owner", fields), { code: "failed-precondition" });
});

test("una baja corta la pareja y conserva historial; una confirmación anterior no retira al reincorporado", async () => {
  const id = "members-rejoin";
  await seed(id);
  const personal = space("member-rejoin-personal");
  await personal.set({ type: "personal", ownerId: "guest" });
  const fields = await confirmation(id);
  assert.deepEqual(await call(id, "removeMember", "owner", fields), { kind: "member-removed" });
  const removed = await db.getAll(member(id, "guest"), ref(id, "guest"));
  assert.equal(removed.some((snapshot) => snapshot.exists), false);
  assert.deepEqual((await space(id).collection("transactions").doc("entry").get()).data(), { createdBy: "guest", amountMinor: 1200 });
  assert.deepEqual((await personal.get()).data(), { type: "personal", ownerId: "guest" });
  const { code } = await call(id, "createInvite", "owner", { role: "editor" });
  await call(id, "acceptInvite", "guest", { code });
  await assert.rejects(call(id, "removeMember", "owner", fields), { code: "failed-precondition" });
  assert.equal((await ref(id, "guest").get()).get("role"), "editor");
});

test("el retiro concurrente con la transferencia no elimina al propietario que gane la carrera", async () => {
  const id = "members-transfer-race";
  await seed(id);
  const fields = await confirmation(id);
  const [, removal] = await Promise.allSettled([
    call(id, "transfer", "owner", { successorUid: "guest" }),
    call(id, "removeMember", "owner", fields),
  ]);
  const ownerUid = (await space(id).get()).get("ownerId");
  assert.equal(ownerUid, removal.status === "fulfilled" ? "owner" : "guest");
  assert.equal((await member(id, ownerUid).get()).get("role"), "owner");
  assert.equal((await ref(id, ownerUid).get()).get("role"), "owner");
});
