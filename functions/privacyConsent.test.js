const assert = require("node:assert/strict");
const { test } = require("node:test");
const { recordPrivacyConsent } = require("./privacyConsent");

// Runs without emulators: only the calls recordPrivacyConsent makes to Firestore.
function fakeDb() {
  const docs = new Map();
  const doc = (path) => ({ path });
  const tx = {
    get: async ({ path }) => ({ exists: docs.has(path) }),
    create: ({ path }, data) => {
      assert.equal(docs.has(path), false, `${path} ya existía`);
      docs.set(path, data);
    },
  };
  return {
    docs, doc,
    collection: (name) => ({ doc: (id) => doc(`${name}/${id}`) }),
    runTransaction: (run) => run(tx),
  };
}

const auth = { uid: "u1" };
const base = { version: "v1", expectedUid: "u1" };

test("sin kind guarda y responde lo mismo que antes", async () => {
  const db = fakeDb();
  assert.deepEqual(await recordPrivacyConsent(db, { auth, data: base }), { version: "v1" });
  assert.deepEqual([...db.docs.keys()], ["users/u1/privacyConsents/v1"]);
  assert.deepEqual(Object.keys(db.docs.get("users/u1/privacyConsents/v1")).sort(), ["acceptedAt", "version"]);
});

// Push v1 stays accepted: installed versions of the app still send it.
for (const [kind, version] of [["bankAlertsPush", "v1"], ["bankAlertsPush", "v2"], ["bankAlertsSms", "v1"]]) {
  test(`${kind} ${version} crea su propio comprobante una sola vez`, async () => {
    const db = fakeDb();
    const data = { ...base, kind, version };
    const path = `users/u1/privacyConsents/${kind}-${version}`;
    assert.deepEqual(await recordPrivacyConsent(db, { auth, data }), { kind, version });
    const first = db.docs.get(path);
    assert.deepEqual(Object.keys(first).sort(), ["acceptedAt", "kind", "version"]);
    assert.equal(first.kind, kind);
    assert.deepEqual(await recordPrivacyConsent(db, { auth, data }), { kind, version });
    assert.equal(db.docs.get(path), first);
    assert.deepEqual([...db.docs.keys()], [path]);
  });
}

test("aceptar push v2 no toca el comprobante v1", async () => {
  const db = fakeDb();
  const kind = "bankAlertsPush";
  await recordPrivacyConsent(db, { auth, data: { ...base, kind } });
  const first = db.docs.get("users/u1/privacyConsents/bankAlertsPush-v1");
  await recordPrivacyConsent(db, { auth, data: { ...base, kind, version: "v2" } });
  assert.equal(db.docs.get("users/u1/privacyConsents/bankAlertsPush-v1"), first);
  assert.equal(db.docs.size, 2);
});

test("rechaza tipos desconocidos, campos de más, otra versión u otra cuenta sin escribir", async () => {
  const db = fakeDb();
  const kind = "bankAlertsPush";
  for (const [data, code] of [
    [{ ...base, kind: "otro" }, "invalid-argument"],
    [{ ...base, kind: null }, "invalid-argument"],
    [{ ...base, kind: "constructor" }, "invalid-argument"],
    [{ ...base, kind: [kind] }, "invalid-argument"],
    [{ ...base, extra: kind }, "invalid-argument"],
    [{ ...base, kind, extra: 1 }, "invalid-argument"],
    [{ ...base, version: "v2" }, "invalid-argument"],
    [{ ...base, kind: "bankAlertsSms", version: "v2" }, "invalid-argument"],
    [{ ...base, kind, version: "v3" }, "invalid-argument"],
    [{ ...base, kind, version: ["v2"] }, "invalid-argument"],
    [{ version: "v1", kind }, "invalid-argument"],
    [{ ...base, kind, expectedUid: "u2" }, "permission-denied"],
  ]) {
    await assert.rejects(recordPrivacyConsent(db, { auth, data }), { code }, JSON.stringify(data));
  }
  await assert.rejects(recordPrivacyConsent(db, { data: { ...base, kind } }), { code: "unauthenticated" });
  assert.equal(db.docs.size, 0);
});

test("una cuenta en eliminación no registra autorizaciones nuevas", async () => {
  const db = fakeDb();
  db.docs.set("accountDeletions/u1", {});
  await assert.rejects(recordPrivacyConsent(db, { auth, data: { ...base, kind: "bankAlertsPush" } }), { code: "failed-precondition" });
  assert.equal(db.docs.size, 1);
});
