const { HttpsError } = require("firebase-functions/v2/https");

const conflict = () => new HttpsError(
  "failed-precondition", "No pudimos actualizar las fechas de este pago. Inténtalo de nuevo.",
);

function civilDay(date, timezone) {
  const parts = new globalThis.Intl.DateTimeFormat("en-US", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value("year").padStart(4, "0")}-${value("month")}-${value("day")}`;
}

function occurrenceCycle(billId, occurrence, timezone) {
  const cycleDueAt = occurrence.get("cycleDueAt");
  if (cycleDueAt != null) {
    if (!cycleDueAt.toDate) throw conflict();
    return civilDay(cycleDueAt.toDate(), timezone);
  }
  const prefix = `${billId}_`;
  const suffix = occurrence.id.startsWith(prefix) ? occurrence.id.slice(prefix.length) : "";
  const historicalKey = /^(\d{4,}-\d{2}-\d{2})(?:~cycle-[1-9]\d*)?$/.exec(suffix);
  if (historicalKey?.[0] === suffix) return historicalKey[1];
  const original = occurrence.get("originalDueAt") ?? occurrence.get("dueAt");
  if (!original?.toDate) throw conflict();
  return civilDay(original.toDate(), timezone);
}

async function readCycles(tx, spaceRef, billRef, timezone) {
  const reservations = billRef.collection("cycles");
  const [occurrences, reserved] = await Promise.all([
    tx.get(spaceRef.collection("billOccurrences").where("billId", "==", billRef.id)),
    tx.get(reservations),
  ]);
  const byCycle = new Map();
  const byId = new Map();
  for (const occurrence of occurrences.docs) {
    const key = occurrenceCycle(billRef.id, occurrence, timezone);
    if (byCycle.has(key)) throw conflict();
    byCycle.set(key, occurrence);
    byId.set(occurrence.id, { occurrence, key });
  }
  const missing = new Set(byCycle.keys());
  for (const reservation of reserved.docs) {
    const occurrence = byCycle.get(reservation.id);
    if (!occurrence || occurrence.id !== reservation.get("occurrenceId")) throw conflict();
    missing.delete(reservation.id);
  }
  return { reservations, byId, byCycle, missing };
}

function persistMissingCycles(tx, cycles, movingKey) {
  if (cycles.missing.size > 350) throw conflict();
  for (const key of cycles.missing) {
    if (key !== movingKey) {
      tx.create(cycles.reservations.doc(key), { occurrenceId: cycles.byCycle.get(key).id });
    }
  }
}

module.exports = { civilDay, readCycles, persistMissingCycles };
