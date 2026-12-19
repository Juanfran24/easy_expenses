const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { deleteApp, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const local = [process.env.FIRESTORE_EMULATOR_HOST, process.env.FIREBASE_AUTH_EMULATOR_HOST]
  .every((host) => /^127\.0\.0\.1:\d+$/.test(host ?? ""));

if (!local) {
  test("Borrado con Google requiere Auth y Firestore locales", { skip: true }, () => {});
} else {
  const app = initializeApp({ projectId: "demo-easy-expenses-privacy-http" }, "google-deletion-test");
  const db = getFirestore(app);
  const auth = getAuth(app);
  const audience = "test-client.apps.googleusercontent.com";
  const secret = randomBytes(32);
  const issuer = "https://accounts.google.com";
  after(() => deleteApp(app));

  function browser(firestore = db) {
    const { manageGoogleAccountDeletion } = require("./accountDeletionGoogle");
    let now = Date.now();
    const token = (nonce, sub, claims = {}) => JSON.stringify({
      nonce, sub, aud: audience, iss: issuer,
      iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + 3600, ...claims,
    });
    const call = (data) => manageGoogleAccountDeletion(firestore, auth, data, {
      audience, secret, now: () => now, verifyCredential: async (credential) => JSON.parse(credential),
    });
    const login = async (sub) => {
      const { nonce } = await call({ action: "beginPreview" });
      return call({ action: "preview", nonce, credential: token(nonce, sub) });
    };
    const confirm = async ({ googlePreviewId, confirmation, receipt }, sub) => {
      const { nonce } = await call({ action: "beginConfirmation", googlePreviewId });
      return call({ action: "request", nonce, googlePreviewId, confirmation, receipt, credential: token(nonce, sub) });
    };
    return { call, login, confirm, token, advance: (ms) => { now += ms; } };
  }

  async function linked({ disabled = false } = {}) {
    const uid = randomUUID();
    const sub = randomUUID();
    const email = `${uid}@example.test`;
    await auth.createUser({ uid, email, disabled });
    await auth.updateUser(uid, { providerToLink: { providerId: "google.com", uid: sub, email } });
    return { uid, sub, email };
  }

  test("la vista previa y la aceptación usan la identidad Google existente, sin emitir sesión", async () => {
    const { uid, sub } = await linked();
    await db.doc(`categories/${uid}`).set({ userId: uid });
    const client = browser();
    const preview = await client.login(sub);
    assert.equal(preview.legacyCount, 1);
    for (const key of ["uid", "idToken", "refreshToken", "customToken"]) assert.equal(key in preview, false);
    assert.deepEqual(await client.confirm(preview, sub), { status: "pending" });
    const { manageAccountDeletion } = require("./accountDeletion");
    const status = await manageAccountDeletion(db, { data: { action: "status", receipt: preview.receipt } });
    assert.ok(["pending", "completed"].includes(status.status));
  });

  test("un correo coincidente o una cuenta deshabilitada no abre datos ni crea una cuenta", async () => {
    const { uid, sub, email } = await linked({ disabled: true });
    const passwordUid = randomUUID();
    const passwordEmail = `${passwordUid}@example.test`;
    await auth.createUser({ uid: passwordUid, email: passwordEmail, password: randomUUID() });
    const unknown = randomUUID();
    const { call, token } = browser();
    for (const [subject, claimedEmail] of [[sub, email], [unknown, passwordEmail]]) {
      const { nonce } = await call({ action: "beginPreview" });
      await assert.rejects(call({
        action: "preview", nonce, credential: token(nonce, subject, { email: claimedEmail, email_verified: true }),
      }), { code: "permission-denied" });
    }
    await assert.rejects(auth.getUserByProviderUid("google.com", unknown), { code: "auth/user-not-found" });
    assert.equal((await auth.getUserByEmail(passwordEmail)).uid, passwordUid);
    assert.equal((await db.doc(`accountDeletions/${uid}`).get()).exists, false);
    assert.equal((await db.doc(`accountDeletions/${passwordUid}`).get()).exists, false);
  });

  test("valida audiencia, emisor, fecha, nonce, caducidad y consumo concurrente", async () => {
    const { sub } = await linked();
    const { call, token, advance } = browser();
    const { nonce } = await call({ action: "beginPreview" });
    const now = Math.floor(Date.now() / 1000);
    for (const invalid of [
      { aud: "different-client" }, { iss: "https://different.example.test" },
      { nonce: "different-nonce" }, { exp: now - 1 }, { iat: now - 900 }, { iat: now + 900 },
    ]) {
      await assert.rejects(call({ action: "preview", nonce, credential: token(nonce, sub, invalid) }),
        { code: "unauthenticated" });
    }
    const command = { action: "preview", nonce, credential: token(nonce, sub) };
    const concurrent = await Promise.allSettled([call(command), call(command)]);
    assert.equal(concurrent.filter(({ status }) => status === "fulfilled").length, 1);
    assert.equal(concurrent.find(({ status }) => status === "rejected").reason.code, "failed-precondition");
    const expired = await call({ action: "beginPreview" });
    advance(6 * 60_000);
    await assert.rejects(call({ action: "preview", ...expired, credential: token(expired.nonce, sub) }),
      { code: "unauthenticated" });
  });

  test("rechaza otra identidad, otro propósito y una vinculación trasladada a otro UID", async () => {
    const first = await linked();
    const other = await linked();
    const client = browser();
    const preview = await client.login(first.sub);
    await assert.rejects(client.confirm(preview, other.sub), { code: "permission-denied" });
    const { nonce } = await client.call({ action: "beginPreview" });
    await assert.rejects(client.call({
      action: "request", ...preview, nonce, credential: client.token(nonce, first.sub),
    }), { code: "unauthenticated" });
    await auth.updateUser(first.uid, { providersToUnlink: ["google.com"] });
    await auth.updateUser(other.uid, { providerToLink: { providerId: "google.com", uid: first.sub, email: first.email } });
    await assert.rejects(client.confirm(preview, first.sub), { code: "permission-denied" });
    assert.equal((await db.doc(`accountDeletions/${first.uid}`).get()).exists, false);
    assert.equal((await db.doc(`accountDeletions/${other.uid}`).get()).exists, false);
  });

  test("un cambio de alcance exige revisar de nuevo y no crea solicitud", async () => {
    const { uid, sub } = await linked();
    const client = browser();
    const preview = await client.login(sub);
    await db.doc(`payments/synthetic-${uid}`).set({ userId: uid });
    await assert.rejects(client.confirm(preview, sub), { code: "failed-precondition" });
    assert.equal((await db.doc(`accountDeletions/${uid}`).get()).exists, false);
    const updated = await client.login(sub);
    assert.equal(updated.legacyCount, preview.legacyCount + 1);
  });

  test("un fallo transitorio al aceptar conserva la confirmación para reintentar", async () => {
    const { uid, sub } = await linked();
    let fail = true;
    const firestore = new Proxy(db, {
      get(target, method) {
        if (method === "runTransaction") {
          return (fn, ...options) => target.runTransaction((tx) => {
            const create = tx.create.bind(tx);
            tx.create = (ref, data) => {
              if (fail && ref.path === `accountDeletions/${uid}`) {
                fail = false;
                throw new Error("fallo sintético antes de aceptar");
              }
              return create(ref, data);
            };
            return fn(tx);
          }, ...options);
        }
        const value = Reflect.get(target, method, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const client = browser(firestore);
    const { googlePreviewId, confirmation, receipt } = await client.login(sub);
    const { nonce } = await client.call({ action: "beginConfirmation", googlePreviewId });
    const command = { action: "request", googlePreviewId, confirmation, receipt, nonce, credential: client.token(nonce, sub) };
    await assert.rejects(client.call(command), /fallo sintético/);
    assert.equal((await db.doc(`accountDeletions/${uid}`).get()).exists, false);
    assert.deepEqual(await client.call(command), { status: "pending" });
  });

  test("la vista previa externa muestra el nombre del sucesor sin su UID", async () => {
    const { uid, sub } = await linked();
    const other = randomUUID();
    const home = db.collection("spaces").doc();
    const batch = db.batch();
    batch.set(home, { type: "household", name: "Hogar ficticio", ownerId: uid });
    batch.set(home.collection("members").doc(uid), { role: "owner", joinedAt: new Date() });
    batch.set(home.collection("members").doc(other), { role: "editor", joinedAt: new Date(), displayNameSnapshot: "Sucesor QA" });
    await batch.commit();
    const preview = await browser().login(sub);
    assert.deepEqual(preview.households[0].successor, { name: "Sucesor QA" });
  });
}
