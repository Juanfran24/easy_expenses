const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { assertAccountWritable } = require("./householdAccess");

const currentVersion = "v1";
// Consents separate from the privacy notice, which is recorded without a kind.
// Push v1 is still accepted for the app versions already installed.
const detectionVersions = { bankAlertsPush: ["v1", "v2"], bankAlertsSms: ["v1"] };
const detectionKinds = Object.keys(detectionVersions);

async function recordPrivacyConsent(db, { auth, data }) {
  if (!auth?.uid) {
    throw new HttpsError("unauthenticated", "Inicia sesión para registrar tu autorización.");
  }
  const hasKind = !!data && Object.hasOwn(data, "kind");
  if (!data || typeof data.expectedUid !== "string"
    || Object.keys(data).length !== (hasKind ? 3 : 2) || (hasKind && !detectionKinds.includes(data.kind))
    || !(hasKind ? detectionVersions[data.kind] : [currentVersion]).includes(data.version)) {
    throw new HttpsError("invalid-argument", "La versión del aviso de privacidad no es válida.");
  }
  if (data.expectedUid !== auth.uid) {
    throw new HttpsError("permission-denied", "Cambió la cuenta durante la autorización.");
  }

  const { version } = data;
  const receipt = hasKind ? { kind: data.kind, version } : { version };
  const id = hasKind ? `${data.kind}-${version}` : version;
  const ref = db.doc(`users/${auth.uid}/privacyConsents/${id}`);
  await db.runTransaction(async (tx) => {
    await assertAccountWritable(tx, db, auth.uid);
    if (!(await tx.get(ref)).exists) {
      tx.create(ref, { ...receipt, acceptedAt: FieldValue.serverTimestamp() });
    }
  });

  return receipt;
}

module.exports = { recordPrivacyConsent };
