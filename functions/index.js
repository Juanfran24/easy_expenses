const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { onCall } = require("firebase-functions/v2/https");
const { defineBoolean, defineInt, defineSecret, defineString } = require("firebase-functions/params");
const { manageAccountDeletion } = require("./accountDeletion");
const { manageGoogleAccountDeletion } = require("./accountDeletionGoogle");
const { sendAccountEmail } = require("./accountEmail");
const { recordPrivacyConsent } = require("./privacyConsent");
const { processAccountDeletion } = require("./accountDeletionWorker");
const { isDocumentId } = require("./householdAccess");
const { manageHousehold } = require("./householdMembership");
const { manageHouseholdBill } = require("./householdBills");

initializeApp();

const deletionGoogleClientId = defineString("DELETION_GOOGLE_CLIENT_ID", { default: "" });
const deletionGoogleNonceSecret = defineSecret("DELETION_GOOGLE_NONCE_SECRET");
// Public deletion endpoints: cap scale-out so abusive traffic cannot grow cost without bound.
const deletionMaxInstances = defineInt("DELETION_MAX_INSTANCES", { default: 3 });
// Web-only Google endpoint; the Android app also calls manageAccountDeletion, so App Check stays off there.
const deletionEnforceAppCheck = defineBoolean("DELETION_ENFORCE_APP_CHECK", { default: false });
// Without these the function declines and the app uses Firebase's own email.
const resendApiKey = defineSecret("RESEND_API_KEY");
const accountEmailFrom = defineString("ACCOUNT_EMAIL_FROM", { default: "" });
const accountEmailSite = defineString("ACCOUNT_EMAIL_SITE", { default: "" });
const deletionLimits = { maxInstances: deletionMaxInstances, concurrency: 20 };
const callableLimits = { maxInstances: 3, concurrency: 20 };

exports.manageHouseholdMembership = onCall(callableLimits, (request) =>
  manageHousehold(getFirestore(), request.auth?.uid, request.data, {
    displayName: typeof request.auth?.token.name === "string" ? request.auth.token.name : undefined,
  })
);

exports.manageHouseholdBill = onCall(callableLimits, (request) =>
  manageHouseholdBill(getFirestore(), request.auth?.uid, request.data)
);

exports.manageAccountDeletion = onCall(deletionLimits, (request) => manageAccountDeletion(getFirestore(), request));
exports.manageGoogleAccountDeletion = onCall({
  ...deletionLimits,
  secrets: [deletionGoogleNonceSecret],
  enforceAppCheck: deletionEnforceAppCheck,
}, ({ data }) =>
  manageGoogleAccountDeletion(getFirestore(), getAuth(), data, {
    audience: deletionGoogleClientId.value(),
    secret: deletionGoogleNonceSecret.value(),
  })
);
exports.sendAccountEmail = onCall({
  ...callableLimits,
  secrets: [resendApiKey],
}, (request) => sendAccountEmail(getFirestore(), getAuth(), request, {
  apiKey: resendApiKey.value(),
  from: accountEmailFrom.value(),
  site: accountEmailSite.value(),
}));
exports.recordPrivacyConsent = onCall(callableLimits, (request) => recordPrivacyConsent(getFirestore(), request));

exports.processAccountDeletion = onDocumentCreated({
  document: "accountDeletions/{uid}",
  retry: true,
  timeoutSeconds: 540,
}, (event) => processAccountDeletion(getFirestore(), getAuth(), event.params.uid));

exports.retryAccountDeletion = onDocumentCreated({
  document: "accountDeletionRetries/{requestId}",
  retry: true,
  timeoutSeconds: 540,
}, async ({ data }) => {
  const uid = data?.get("uid");
  if (!isDocumentId(uid)) return;
  await processAccountDeletion(getFirestore(), getAuth(), uid, { resumeReview: true });
  await data.ref.delete();
});
