const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const { setTimeout, clearTimeout } = require("node:timers");
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { manageHousehold } = require("./householdMembership");

const projectId = "demo-easy-expenses-household";
const functionsHost = process.env.FUNCTIONS_EMULATOR_HOST ?? "127.0.0.1:5001";
assert.match(functionsHost, /^127\.0\.0\.1:\d+$/);
assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^127\.0\.0\.1:\d+$/);
const app = initializeApp({ projectId });
const db = getFirestore(app);
after(() => deleteApp(app));

async function seed(spaceId, type = "household", ownerUid = "owner") {
  const space = db.doc(`spaces/${spaceId}`);
  const batch = db.batch();
  batch.set(space, { type, ownerId: ownerUid });
  for (const [uid, role, joinedAt] of [
    [ownerUid, "owner", 1000],
    ["oldest", "viewer", 2000],
    ["later", "editor", 3000],
  ]) {
    batch.set(space.collection("members").doc(uid), {
      role, joinedAt: Timestamp.fromMillis(joinedAt), displayNameSnapshot: uid,
    });
    batch.set(db.doc(`users/${uid}/spaceRefs/${spaceId}`), { role });
  }
  batch.set(space.collection("transactions").doc("historic"), { createdBy: "owner", amountMinor: 1500 });
  await batch.commit();
  return space;
}

const call = (spaceId, action, uid = "owner", successorUid) =>
  manageHousehold(db, uid, { spaceId, action, successorUid });

test("el propietario transfiere al miembro más antiguo y después sale conservando el historial", async () => {
  const spaceId = "transfer-and-leave";
  const space = await seed(spaceId);
  await assert.rejects(call(spaceId, "leave"), { code: "failed-precondition" });
  assert.deepEqual(await call(spaceId, "preview"), {
    kind: "candidate", uid: "oldest", name: "oldest",
  });
  assert.deepEqual(await call(spaceId, "transfer", "owner", "oldest"), {
    kind: "transferred", ownerId: "oldest",
  });
  assert.equal((await space.get()).get("ownerId"), "oldest");
  for (const [uid, role] of [["owner", "editor"], ["oldest", "owner"], ["later", "editor"]]) {
    assert.equal((await space.collection("members").doc(uid).get()).get("role"), role);
    assert.equal((await db.doc(`users/${uid}/spaceRefs/${spaceId}`).get()).get("role"), role);
  }
  assert.deepEqual(await call(spaceId, "leave"), { kind: "left" });
  assert.equal((await space.collection("members").doc("owner").get()).exists, false);
  assert.equal((await db.doc(`users/owner/spaceRefs/${spaceId}`).get()).exists, false);
  assert.deepEqual((await space.collection("transactions").doc("historic").get()).data(), {
    createdBy: "owner", amountMinor: 1500,
  });
});

test("una confirmación desactualizada no transfiere a otro miembro", async () => {
  const spaceId = "stale-confirmation";
  const space = await seed(spaceId);
  await call(spaceId, "leave", "oldest");
  assert.deepEqual(await call(spaceId, "transfer", "owner", "oldest"), {
    kind: "candidate", uid: "later", name: "later",
  });
  assert.equal((await space.get()).get("ownerId"), "owner");
  await call(spaceId, "leave", "later");
  assert.deepEqual(await call(spaceId, "transfer", "owner", "later"), { kind: "no-successor" });
  assert.equal((await space.get()).get("ownerId"), "owner");
});

test("dos confirmaciones concurrentes solo transfieren una vez y el empate se resuelve por ID", async () => {
  const spaceId = "concurrent-confirmation";
  const space = await seed(spaceId);
  await space.collection("members").doc("later").update({ joinedAt: Timestamp.fromMillis(2000) });
  const results = await Promise.allSettled([
    call(spaceId, "transfer", "owner", "later"),
    call(spaceId, "transfer", "owner", "later"),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled" && result.value.kind === "transferred").length, 1);
  assert.equal((await space.get()).get("ownerId"), "later");
  const owners = await space.collection("members").where("role", "==", "owner").get();
  assert.deepEqual(owners.docs.map((doc) => doc.id), ["later"]);
});

test("si la salida del sucesor coincide con la transferencia, el Hogar conserva un propietario activo", async () => {
  const spaceId = "concurrent-exit";
  const space = await seed(spaceId);
  const [transfer, leave] = await Promise.allSettled([
    call(spaceId, "transfer", "owner", "oldest"),
    call(spaceId, "leave", "oldest"),
  ]);
  assert.equal(transfer.status, "fulfilled");
  const owners = await space.collection("members").where("role", "==", "owner").get();
  const ownerId = (await space.get()).get("ownerId");
  assert.deepEqual(owners.docs.map((doc) => doc.id), [ownerId]);
  assert.equal((await db.doc(`users/${ownerId}/spaceRefs/${spaceId}`).get()).get("role"), "owner");
  if (leave.status === "fulfilled") {
    assert.deepEqual(transfer.value, { kind: "candidate", uid: "later", name: "later" });
    assert.equal(ownerId, "owner");
  } else {
    assert.equal(leave.reason.code, "failed-precondition");
    assert.deepEqual(transfer.value, { kind: "transferred", ownerId: "oldest" });
    assert.equal(ownerId, "oldest");
  }
});

test("rechaza al no miembro, al editor y a espacios que no son Hogar", async () => {
  await seed("permissions");
  await seed("personal-space", "personal");
  await assert.rejects(call("permissions", "preview", "outside"), { code: "permission-denied" });
  await assert.rejects(call("permissions", "transfer", "later", "oldest"), { code: "permission-denied" });
  await assert.rejects(call("permissions", "transfer", "oldest", "later"), { code: "permission-denied" });
  await assert.rejects(call("personal-space", "leave"), { code: "permission-denied" });
  await assert.rejects(call("permissions", "transfer", "owner", "later/invalid"), { code: "invalid-argument" });
});

test("una referencia ausente impide transferir sin cambios parciales", async () => {
  const spaceId = "missing-successor-ref";
  const space = await seed(spaceId);
  await db.doc(`users/oldest/spaceRefs/${spaceId}`).delete();
  await assert.rejects(call(spaceId, "transfer", "owner", "oldest"), { code: "failed-precondition" });
  assert.equal((await space.get()).get("ownerId"), "owner");
  assert.equal((await space.collection("members").doc("owner").get()).get("role"), "owner");
  assert.equal((await space.collection("members").doc("oldest").get()).get("role"), "viewer");
});

test("el callable obtiene la identidad del token y confirma la transferencia", async () => {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "";
  assert.match(authHost, /^127\.0\.0\.1:\d+$/);
  const signup = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  assert.equal(signup.status, 200);
  const { localId, idToken } = await signup.json();
  const spaceId = "callable-transfer";
  const space = await seed(spaceId, "household", localId);
  const url = `http://${functionsHost}/${projectId}/us-central1/manageHouseholdMembership`;
  const request = (data, token) => fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data }),
  });
  const unsigned = await request({ spaceId, action: "preview", uid: localId });
  assert.equal(unsigned.status, 401);

  const preview = await request({ spaceId, action: "preview" }, idToken);
  assert.equal(preview.status, 200);
  assert.equal((await preview.json()).result.uid, "oldest");
  const transfer = await request({ spaceId, action: "transfer", successorUid: "oldest" }, idToken);
  assert.equal(transfer.status, 200);
  assert.deepEqual((await transfer.json()).result, { kind: "transferred", ownerId: "oldest" });
  assert.equal((await space.get()).get("ownerId"), "oldest");
});

test("dos sesiones reciben el cambio de rol y la baja mientras observan el mismo Hogar", async () => {
  const { initializeApp: initClient, deleteApp: deleteClient } = require("firebase/app");
  const { connectAuthEmulator, getAuth, signInAnonymously } = require("firebase/auth");
  const {
    connectFirestoreEmulator, doc, getFirestore: clientFirestore, getDocFromServer, onSnapshot, terminate,
  } = require("firebase/firestore");
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "";
  assert.match(authHost, /^127\.0\.0\.1:\d+$/);
  const applications = [];
  async function session(name) {
    const client = initClient({ projectId, apiKey: "fake-key" }, name);
    applications.push(client);
    const auth = getAuth(client);
    connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true });
    return (await signInAnonymously(auth)).user;
  }
  async function callable(user, data) {
    const token = await user.getIdToken();
    const url = `http://${functionsHost}/${projectId}/us-central1/manageHouseholdMembership`;
    const response = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data }),
    });
    const body = await response.json();
    assert.equal(response.status, 200, body.error?.message);
    return body.result;
  }

  const spaceId = "callable-observed-membership";
  let guestDb;
  let unsubscribe;
  try {
    const owner = await session("observing-owner");
    const guest = await session("observing-guest");
    const home = await seed(spaceId, "household", owner.uid);
    const invite = await callable(owner, { action: "createInvite", spaceId, role: "editor" });
    assert.deepEqual(await callable(guest, { action: "acceptInvite", code: invite.code }), {
      kind: "joined", spaceId, role: "editor",
    });
    guestDb = clientFirestore(applications[1]);
    const port = Number(process.env.FIRESTORE_EMULATOR_HOST.split(":")[1]);
    connectFirestoreEmulator(guestDb, "127.0.0.1", port);
    const membershipRef = doc(guestDb, "spaces", spaceId, "members", guest.uid);
    const events = [];
    let dispatch;
    function nextEvent() {
      if (events.length) return Promise.resolve(events.shift());
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("No llegó el evento del servidor")), 8000);
        dispatch = (event) => {
          clearTimeout(timeout);
          dispatch = undefined;
          resolve(event);
        };
      });
    }
    function enqueue(event) {
      if (dispatch) dispatch(event);
      else events.push(event);
    }
    unsubscribe = onSnapshot(membershipRef, { includeMetadataChanges: true }, (snapshot) => {
      if (!snapshot.metadata.fromCache) enqueue(snapshot.exists() ? snapshot.get("role") : "missing");
    }, (error) => enqueue(error.code));
    assert.equal(await nextEvent(), "editor");

    async function expectedMember() {
      const { members } = await callable(owner, { action: "listMembers", spaceId });
      const { role, joinedAt, version } = members.find(({ uid }) => uid === guest.uid);
      return { role, joinedAt, version };
    }
    await callable(owner, { action: "changeRole", spaceId, memberUid: guest.uid, expected: await expectedMember(), role: "viewer" });
    assert.equal(await nextEvent(), "viewer");
    await callable(owner, { action: "removeMember", spaceId, memberUid: guest.uid, expected: await expectedMember() });
    assert.match(await nextEvent(), /^(permission-denied|missing)$/);
    const index = await getDocFromServer(doc(guestDb, "users", guest.uid, "spaceRefs", spaceId));
    assert.equal(index.exists(), false);
    assert.equal((await home.collection("transactions").doc("historic").get()).exists, true);
  } finally {
    unsubscribe?.();
    if (guestDb) await terminate(guestDb);
    await Promise.all(applications.map(deleteClient));
  }
});
