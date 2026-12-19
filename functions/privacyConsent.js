const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { assertAccountWritable } = require("./householdAccess");

const currentVersion = "v1";

async function recordPrivacyConsent(db, { auth, data }) {
  if (!auth?.uid) {
    throw new HttpsError("unauthenticated", "Inicia sesión para registrar tu autorización.");
  }
  if (!data || data.version !== currentVersion || typeof data.expectedUid !== "string" || Object.keys(data).length !== 2) {
    throw new HttpsError("invalid-argument", "La versión del aviso de privacidad no es válida.");
  }
  if (data.expectedUid !== auth.uid) {
    throw new HttpsError("permission-denied", "Cambió la cuenta durante la autorización.");
  }

  const ref = db.doc(`users/${auth.uid}/privacyConsents/${currentVersion}`);
  await db.runTransaction(async (tx) => {
    await assertAccountWritable(tx, db, auth.uid);
    if (!(await tx.get(ref)).exists) {
      tx.create(ref, { version: currentVersion, acceptedAt: FieldValue.serverTimestamp() });
    }
  });

  return { version: currentVersion };
}

module.exports = { recordPrivacyConsent };
