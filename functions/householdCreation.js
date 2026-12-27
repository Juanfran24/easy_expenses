const { createHash } = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { assertAccountWritable, householdRefs, invalidRequest } = require("./householdAccess");

// Mantener en sincronía con SUPPORTED_CURRENCIES y las reglas de Firestore.
const currencies = new Set(["COP", "USD", "EUR"]);

async function createHousehold(db, uid, { requestId, name, baseCurrency, timezone }, context) {
  const trimmedName = typeof name === "string" ? name.trim() : "";
  if (!trimmedName || trimmedName.length > 60 || !currencies.has(baseCurrency)
      || typeof requestId !== "string" || !/^[A-Za-z0-9]{20}$/.test(requestId)
      || typeof timezone !== "string" || !/^[A-Za-z][A-Za-z0-9_+/-]{0,99}$/.test(timezone)) {
    throw invalidRequest();
  }
  try {
    new globalThis.Intl.DateTimeFormat("es", { timeZone: timezone });
  } catch {
    throw invalidRequest();
  }

  const key = createHash("sha256").update(JSON.stringify([uid, requestId])).digest("hex");
  const spaceId = `household_${key}`;
  const refs = householdRefs(db, spaceId);
  const result = { kind: "household-created", spaceId };
  return db.runTransaction(async (tx) => {
    await assertAccountWritable(tx, db, uid);
    const existing = await tx.get(refs.spaceRef);
    if (existing.exists) {
      if (existing.get("type") !== "household" || existing.get("name") !== trimmedName
          || existing.get("baseCurrency") !== baseCurrency || existing.get("timezone") !== timezone) {
        throw new HttpsError("already-exists", "La solicitud ya fue usada con otros datos.");
      }
      return result;
    }

    const now = FieldValue.serverTimestamp();
    tx.create(refs.spaceRef, {
      type: "household", name: trimmedName, baseCurrency, timezone, ownerId: uid,
      createdAt: now, updatedAt: now, schemaVersion: 2,
    });
    tx.create(refs.members.doc(uid), {
      role: "owner", displayNameSnapshot: context?.displayName?.trim() || "Propietario", joinedAt: now,
    });
    tx.create(refs.indexFor(uid), { role: "owner" });
    tx.create(refs.spaceRef.collection("accounts").doc("unassigned"), {
      name: "Sin asignar", type: "cash", currency: baseCurrency, openingBalanceMinor: 0,
      includeInTotal: true, sortOrder: 0, createdBy: uid, createdAt: now, updatedAt: now, schemaVersion: 2,
    });
    return result;
  });
}

module.exports = { createHousehold };
