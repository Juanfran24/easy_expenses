const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { onCall } = require("firebase-functions/v2/https");
const { manageHousehold } = require("./householdMembership");

initializeApp();

exports.manageHouseholdMembership = onCall((request) =>
  manageHousehold(getFirestore(), request.auth?.uid, request.data)
);
