const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setTimeout: delay } = require("node:timers/promises");
const { deleteApp, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const projectId = process.env.GCLOUD_PROJECT;
const isLocal = projectId?.startsWith("demo-")
  && /^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? "")
  && /^127\.0\.0\.1:\d+$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "")
  && /^127\.0\.0\.1:\d+$/.test(process.env.FUNCTIONS_EMULATOR_HOST ?? "");

if (!isLocal) {
  test("La autorización requiere emuladores locales en un proyecto demo", { skip: true }, () => {});
} else {
  const app = initializeApp({ projectId }, "privacy-consent-test");
  const db = getFirestore(app);
  after(() => deleteApp(app));
  const headers = { "content-type": "application/json" };

  async function call(name, data, token) {
    const response = await fetch(`http://${process.env.FUNCTIONS_EMULATOR_HOST}/${projectId}/us-central1/${name}`, {
      method: "POST",
      headers: token ? { ...headers, authorization: `Bearer ${token}` } : headers,
      body: JSON.stringify({ data }),
    });
    assert.match(response.headers.get("content-type") ?? "", /application\/json/, `${name}: HTTP ${response.status}`);
    return response.json();
  }

  async function account() {
    const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email: `${randomUUID()}@example.test`, password: "SyntheticQA123!", returnSecureToken: true }),
    });
    assert.equal(response.status, 200);
    const { localId, idToken } = await response.json();
    return { uid: localId, token: idToken };
  }

  const record = (data, token) => call("recordPrivacyConsent", data, token);

  test("requiere autenticación y acepta solo la versión vigente sin UID en el cuerpo", async () => {
    assert.equal((await record({ version: "v1" })).error.status, "UNAUTHENTICATED");
    const { uid, token } = await account();
    assert.equal((await record({ version: "otra" }, token)).error.status, "INVALID_ARGUMENT");
    assert.equal((await record({ version: "v1", uid: "otro" }, token)).error.status, "INVALID_ARGUMENT");
    assert.equal((await record({ version: "v1", expectedUid: "otro" }, token)).error.status, "PERMISSION_DENIED");
    assert.equal((await db.doc(`users/${uid}/privacyConsents/v1`).get()).exists, false);
  });

  test("concurrencia y reintento conservan la primera fecha del servidor", async () => {
    const { uid, token } = await account();
    const result = { result: { version: "v1" } };
    const ref = db.doc(`users/${uid}/privacyConsents/v1`);
    const input = { version: "v1", expectedUid: uid };
    const receipts = await Promise.all(Array.from({ length: 3 }, () => record(input, token)));
    assert.deepEqual(receipts, [result, result, result]);
    const first = (await ref.get()).data();
    assert.deepEqual(Object.keys(first).sort(), ["acceptedAt", "version"]);
    assert.equal(first.version, "v1");
    assert.equal(typeof first.acceptedAt.toMillis(), "number");
    assert.deepEqual(await record(input, token), result);
    assert.deepEqual((await ref.get()).data(), first);
  });

  test("cada canal de detección tiene su comprobante, independiente del aviso de privacidad", async () => {
    const { uid, token } = await account();
    const consents = db.collection(`users/${uid}/privacyConsents`);
    const base = { version: "v1", expectedUid: uid };
    assert.equal((await record({ ...base, kind: "otro" }, token)).error.status, "INVALID_ARGUMENT");
    assert.equal((await record({ ...base, kind: "bankAlertsPush", expectedUid: "otro" }, token)).error.status, "PERMISSION_DENIED");
    assert.equal((await consents.get()).size, 0);

    assert.equal((await record({ ...base, kind: "bankAlertsSms", version: "v2" }, token)).error.status, "INVALID_ARGUMENT");
    assert.equal((await record({ ...base, version: "v2" }, token)).error.status, "INVALID_ARGUMENT");
    assert.equal((await consents.get()).size, 0);

    for (const [kind, version] of [["bankAlertsPush", "v1"], ["bankAlertsPush", "v2"], ["bankAlertsSms", "v1"]]) {
      const result = { result: { kind, version } };
      const input = { ...base, kind, version };
      assert.deepEqual(await Promise.all([record(input, token), record(input, token)]), [result, result]);
      const first = (await consents.doc(`${kind}-${version}`).get()).data();
      assert.deepEqual(Object.keys(first).sort(), ["acceptedAt", "kind", "version"]);
      assert.deepEqual(await record(input, token), result);
      assert.deepEqual((await consents.doc(`${kind}-${version}`).get()).data(), first);
    }
    assert.equal((await consents.doc("v1").get()).exists, false);
    assert.deepEqual(await record(base, token), { result: { version: "v1" } });
    assert.deepEqual((await consents.get()).docs.map(({ id }) => id).sort(), ["bankAlertsPush-v1", "bankAlertsPush-v2", "bankAlertsSms-v1", "v1"]);
  });

  test("una solicitud de eliminación bloquea un comprobante nuevo", async () => {
    const { uid, token } = await account();
    await db.doc(`accountDeletions/${uid}`).set({ stage: "review" });
    assert.equal((await record({ version: "v1", expectedUid: uid }, token)).error.status, "FAILED_PRECONDITION");
    assert.equal((await db.doc(`users/${uid}/privacyConsents/v1`).get()).exists, false);
  });

  test("el cliente no puede escribir un comprobante directamente", async () => {
    const { uid, token } = await account();
    for (const id of ["v1", "bankAlertsPush-v1"]) {
      const endpoint = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${projectId}/databases/(default)/documents/users/${uid}/privacyConsents/${id}`;
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { ...headers, authorization: `Bearer ${token}` },
        body: JSON.stringify({ fields: { version: { stringValue: "v1" } } }),
      });
      assert.equal(response.status, 403, await response.text());
    }
  });

  for (const overlapping of [false, true]) {
    test(overlapping ? "un comprobante solapado con el borrado no reaparece" : "la eliminación de cuenta retira el comprobante", async () => {
      const { uid, token } = await account();
      const consent = () => record({ version: "v1", expectedUid: uid }, token);
      if (!overlapping) {
        const kind = "bankAlertsPush";
        assert.deepEqual(await consent(), { result: { version: "v1" } });
        assert.deepEqual(await record({ kind, version: "v1", expectedUid: uid }, token), { result: { kind, version: "v1" } });
      }
      const deletion = (data) => call("manageAccountDeletion", data, token);
      const preview = await deletion({ action: "preview" });
      assert.ok(preview.result?.confirmation, JSON.stringify(preview));
      const request = deletion({
        action: "request",
        confirmation: preview.result.confirmation,
        receipt: preview.result.receipt,
      });
      const [result, receipt] = await Promise.all([request, overlapping ? consent() : null]);
      assert.ok(result.result?.status, JSON.stringify(result));
      if (receipt) assert.ok(receipt.result?.version === "v1" || receipt.error?.status === "FAILED_PRECONDITION", JSON.stringify(receipt));
      const job = db.doc(`accountDeletions/${uid}`);
      const deadline = Date.now() + 20_000;
      while ((await job.get()).get("stage") !== "completed" && Date.now() < deadline) await delay(150);
      assert.equal((await job.get()).get("stage"), "completed");
      assert.equal((await db.collection(`users/${uid}/privacyConsents`).get()).size, 0);
    });
  }
}
