const { createHash, createHmac, randomBytes, timingSafeEqual } = require("node:crypto");
const { Buffer } = require("node:buffer");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { OAuth2Client } = require("google-auth-library");
const { acceptDeletion, isToken } = require("./accountDeletion");
const { previewAccountDeletion } = require("./accountDeletionPreview");

const google = new OAuth2Client();
const challengeSeconds = 5 * 60;
const previewSeconds = 15 * 60;
const clockSkewSeconds = 30;
const noncePattern = /^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{64})$/;

function invalidProof() {
  return new HttpsError("unauthenticated", "Vuelve a verificar tu cuenta de Google.");
}

function unavailableAccount() {
  return new HttpsError("permission-denied", "No pudimos verificar una cuenta vinculada para esta solicitud.");
}

function unavailablePreview() {
  return new HttpsError("failed-precondition", "Vuelve a consultar y confirmar el alcance de la eliminación.");
}

function signature(secret, values) {
  return createHmac("sha256", secret).update(JSON.stringify(values)).digest("hex");
}

function issueNonce(secret, purpose, previewId, now) {
  const random = randomBytes(16).toString("hex");
  return `${now}.${random}.${signature(secret, [purpose, previewId, now, random])}`;
}

function validateNonce(secret, nonce, purpose, previewId, now) {
  const match = typeof nonce === "string" && nonce.match(noncePattern);
  if (!match) throw invalidProof();
  const issuedAt = Number(match[1]);
  const expected = signature(secret, [purpose, previewId, issuedAt, match[2]]);
  if (issuedAt > now || now - issuedAt >= challengeSeconds
      || !timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(match[3], "hex"))) {
    throw invalidProof();
  }
  return issuedAt;
}

async function verifyGoogleCredential(credential, audience) {
  return (await google.verifyIdToken({ idToken: credential, audience })).getPayload();
}

async function readGoogleProof(data, purpose, previewId, options, now) {
  const issuedAt = validateNonce(options.secret, data.nonce, purpose, previewId, now);
  if (typeof data.credential !== "string" || !data.credential || data.credential.length > 8192) throw invalidProof();
  let proof;
  try {
    proof = await options.verifyCredential(data.credential, options.audience);
  } catch {
    throw invalidProof();
  }
  if (!proof || proof.aud !== options.audience || !["accounts.google.com", "https://accounts.google.com"].includes(proof.iss)
      || !Number.isSafeInteger(proof.exp) || proof.exp <= now || !Number.isSafeInteger(proof.iat)
      || proof.iat < issuedAt - clockSkewSeconds || proof.iat > now + clockSkewSeconds
      || proof.nonce !== data.nonce || typeof proof.sub !== "string" || !proof.sub || proof.sub.length > 255) {
    throw invalidProof();
  }
  return proof;
}

async function linkedAccount(auth, sub) {
  try {
    const user = await auth.getUserByProviderUid("google.com", sub);
    if (user.disabled || !user.providerData.some((provider) => provider.providerId === "google.com" && provider.uid === sub)) {
      throw unavailableAccount();
    }
    return user;
  } catch (error) {
    if (error.code === "auth/user-not-found") throw unavailableAccount();
    throw error;
  }
}

function googlePreviewRef(db, id) {
  if (!isToken(id)) throw unavailablePreview();
  return db.collection("accountDeletionGooglePreviews").doc(id);
}

function readActivePreview(snapshot, now) {
  const preview = snapshot.data();
  if (!preview || preview.used || preview.expiresAt.toMillis() <= now * 1000) throw unavailablePreview();
  return preview;
}

function receiptHash(receipt) {
  return createHash("sha256").update(receipt).digest("hex");
}

async function manageGoogleAccountDeletion(db, auth, data, {
  audience, secret, now: getTime = Date.now, verifyCredential = verifyGoogleCredential,
}) {
  if (!audience || !secret || Buffer.byteLength(secret) < 32) {
    throw new HttpsError("unavailable", "La verificación con Google todavía no está disponible.");
  }
  const options = { audience, secret, verifyCredential };
  const now = Math.floor(getTime() / 1000);
  switch (data?.action) {
    case "beginPreview":
      return { nonce: issueNonce(secret, "preview", null, now) };
    case "preview": {
      const proof = await readGoogleProof(data, "preview", null, options, now);
      const user = await linkedAccount(auth, proof.sub);
      const googlePreviewId = signature(secret, ["preview-record", data.nonce]);
      const ref = googlePreviewRef(db, googlePreviewId);
      const preview = await previewAccountDeletion(db, user.uid);
      const receipt = randomBytes(32).toString("hex");
      try {
        await ref.create({
          uid: user.uid, sub: proof.sub, confirmation: preview.confirmation, receiptHash: receiptHash(receipt),
          expiresAt: Timestamp.fromMillis((now + previewSeconds) * 1000),
        });
      } catch (error) {
        if (error.code === 6) throw unavailablePreview(); // Firestore ALREADY_EXISTS
        throw error;
      }
      const households = preview.households.map(({ spaceId, action, name, successor }) => ({
        spaceId, action, name, ...(successor ? { successor: { name: successor.name } } : {}),
      }));
      return { ...preview, households, receipt, googlePreviewId };
    }
    case "beginConfirmation": {
      const ref = googlePreviewRef(db, data.googlePreviewId);
      readActivePreview(await ref.get(), now);
      return { nonce: issueNonce(secret, "request", ref.id, now) };
    }
    case "request": {
      const ref = googlePreviewRef(db, data.googlePreviewId);
      const proof = await readGoogleProof(data, "request", ref.id, options, now);
      const user = await linkedAccount(auth, proof.sub);
      return acceptDeletion(db, user.uid, data, Math.min(proof.iat, now), {
        async validate(tx) {
          const snapshot = await tx.get(ref);
          const checkedAt = Math.floor(getTime() / 1000);
          validateNonce(secret, data.nonce, "request", ref.id, checkedAt);
          const preview = readActivePreview(snapshot, checkedAt);
          if (preview.uid !== user.uid || preview.sub !== proof.sub) throw unavailableAccount();
          if (data.confirmation !== preview.confirmation || !isToken(data.receipt)
              || receiptHash(data.receipt) !== preview.receiptHash) throw unavailablePreview();
        },
        consume: (tx) => tx.update(ref, {
          used: true, uid: FieldValue.delete(), sub: FieldValue.delete(),
          confirmation: FieldValue.delete(), receiptHash: FieldValue.delete(),
        }),
      });
    }
    default:
      throw new HttpsError("invalid-argument", "La acción de verificación no es válida.");
  }
}

module.exports = { manageGoogleAccountDeletion };
