const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { after, test } = require("node:test");
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { manageHousehold } = require("./householdMembership");

assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^127\.0\.0\.1:\d+$/);
const projectId = "demo-easy-expenses-household";
const app = initializeApp({ projectId });
const db = getFirestore(app);
after(() => deleteApp(app));

const request = (baseCurrency = "EUR") => ({
  action: "createHousehold",
  requestId: randomBytes(10).toString("hex"),
  name: " Casa del Parque ",
  baseCurrency,
  timezone: "America/Bogota",
});

test("crea el Hogar, el propietario y la cuenta inicial una sola vez al reintentar en paralelo", async () => {
  const input = request();
  const uid = `creator-${input.requestId}`;
  const create = () => manageHousehold(db, uid, { ...input, ownerId: "otro-uid" }, { displayName: "Ana" });
  const [first, retry] = await Promise.all([create(), create()]);
  assert.equal(first.kind, "household-created");
  assert.deepEqual(retry, first);
  const space = db.collection("spaces").doc(first.spaceId);
  const [saved, member, index, account] = await db.getAll(
    space, space.collection("members").doc(uid),
    db.doc(`users/${uid}/spaceRefs/${first.spaceId}`),
    space.collection("accounts").doc("unassigned")
  );
  assert.equal(saved.get("ownerId"), uid);
  assert.equal(saved.get("type"), "household");
  assert.equal(saved.get("name"), "Casa del Parque");
  assert.equal(saved.get("baseCurrency"), "EUR");
  assert.equal(saved.get("timezone"), "America/Bogota");
  assert.equal(member.get("displayNameSnapshot"), "Ana");
  assert.equal(member.get("role"), "owner");
  assert.equal(index.get("role"), "owner");
  assert.equal(account.get("currency"), "EUR");
  assert.equal(account.get("openingBalanceMinor"), 0);
  await assert.rejects(manageHousehold(db, uid, { ...input, baseCurrency: "USD" }), { code: "already-exists" });
});

test("acepta COP y USD y separa la misma clave entre cuentas", async () => {
  const input = request("COP");
  const first = await manageHousehold(db, "creator-cop", input);
  const second = await manageHousehold(db, "creator-usd", { ...input, baseCurrency: "USD" });
  assert.notEqual(first.spaceId, second.spaceId);
  const spaces = await Promise.all([first, second].map(({ spaceId }) => db.doc(`spaces/${spaceId}`).get()));
  assert.deepEqual(spaces.map((space) => space.get("baseCurrency")), ["COP", "USD"]);
});

test("rechaza sesiones ausentes y parámetros inválidos sin crear el Hogar", async () => {
  const input = request();
  const uid = `invalid-${input.requestId}`;
  await assert.rejects(manageHousehold(db, undefined, input), { code: "unauthenticated" });
  for (const fields of [{ name: " " }, { baseCurrency: "MXN" }, { timezone: "Mars/Olympus" }, { requestId: "a/b" }]) {
    await assert.rejects(manageHousehold(db, uid, { ...input, ...fields }), { code: "invalid-argument" });
  }
  assert.equal((await db.collection(`users/${uid}/spaceRefs`).get()).size, 0);
});

test("el callable permite crear con una sesión autenticada y devuelve el ID confirmado", async () => {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "";
  const functionsHost = process.env.FUNCTIONS_EMULATOR_HOST ?? "127.0.0.1:5001";
  assert.match(authHost, /^127\.0\.0\.1:\d+$/);
  assert.match(functionsHost, /^127\.0\.0\.1:\d+$/);
  const signup = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  assert.equal(signup.status, 200);
  const { localId, idToken } = await signup.json();
  const response = await fetch(`http://${functionsHost}/${projectId}/us-central1/manageHouseholdMembership`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: request("USD") }),
  });
  assert.equal(response.status, 200);
  const { result } = await response.json();
  assert.equal(result.kind, "household-created");
  assert.equal((await db.doc(`spaces/${result.spaceId}`).get()).get("ownerId"), localId);
});
