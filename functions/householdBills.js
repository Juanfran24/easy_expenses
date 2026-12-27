const { createHash } = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { assertAccountWritable, isDocumentId } = require("./householdAccess");
const { computeRecurrenceOccurrenceDates } = require("./recurrenceCalendar");
const { civilDay, readCycles, persistMissingCycles } = require("./householdBillCycles");

const actions = new Set(["create", "edit", "materialize", "pay", "undo", "skip", "stopRepeating"]);
const invalid = () => new HttpsError("invalid-argument", "Revisa los datos del pago e inténtalo de nuevo.");
const stale = () => new HttpsError("failed-precondition", "El pago cambió. Actualiza la lista e inténtalo de nuevo.");
const occupied = () => new HttpsError("already-exists", "Ya hay un pago en esa fecha. Elige otra.");
const forbidden = () => new HttpsError("permission-denied", "No tienes permiso para cambiar los pagos de este espacio.");
const archived = (label, document) => new HttpsError(
  "invalid-argument", `${label} ${document.get("name")} está archivada. Edita el pago y elige otra.`,
);
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const amountIsValid = (value) => Number.isSafeInteger(value) && value > 0;

function parseDate(value) {
  if (typeof value !== "string") throw invalid();
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value
      || date.getUTCFullYear() < 100 || date.getUTCFullYear() > 9999) throw invalid();
  return date;
}

function recurrenceInput(value) {
  if (value == null) return null;
  const { frequency, interval, weekday, dayOfMonth, count } = value;
  if (!["weekly", "monthly", "yearly"].includes(frequency)
      || !Number.isInteger(interval) || interval < 1 || interval > 365
      || (weekday !== undefined && (!Number.isInteger(weekday) || weekday < 0 || weekday > 6))
      || (dayOfMonth !== undefined && (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31))
      || (count != null && (!Number.isSafeInteger(count) || count < 1))) throw invalid();
  const startsAt = parseDate(value.startsAt);
  const endsAt = value.endsAt == null ? null : parseDate(value.endsAt);
  if (endsAt && endsAt < startsAt) throw invalid();
  return {
    frequency, interval, startsAt, endsAt, count: count ?? null,
    ...(weekday === undefined ? {} : { weekday }),
    ...(dayOfMonth === undefined ? {} : { dayOfMonth }),
  };
}

function storedRecurrence(value) {
  if (!value) return null;
  return {
    ...value,
    startsAt: value.startsAt.toDate(),
    endsAt: value.endsAt?.toDate() ?? null,
  };
}

// Debe reflejar `startsNewSeries` de src/features/recurrence/continueRecurrence.ts.
function startsNewSeries(previous, next) {
  return ["frequency", "interval", "weekday", "dayOfMonth"].some((field) => previous[field] !== next[field])
    || (previous.count == null && next.count != null);
}

// Una cuota pendiente que quita el sistema se borra con su reserva: si la repetición vuelve, se crea otra vez.
function removeCycles(tx, cycles, entries) {
  for (const { occurrence, key } of entries) {
    cycles.missing.delete(key);
    tx.delete(cycles.reservations.doc(key));
    tx.delete(occurrence.ref);
  }
}

// Mismos topes que firestore.rules. Un pago anterior a ellos se puede editar si ese campo no cambia.
function exceedsLimits({ name, note = "", reminderOffsetsDays }, current) {
  return (name.length > 200 && name !== current?.name)
    || (note.length > 1000 && note !== current?.note)
    || (reminderOffsetsDays.length > 10
      && JSON.stringify(reminderOffsetsDays) !== JSON.stringify(current?.reminderOffsetsDays));
}

function billInput(value, current) {
  const name = typeof value?.name === "string" ? value.name.trim() : "";
  if (!name || !amountIsValid(value.defaultAmountMinor)
      || !isDocumentId(value.categoryId)
      || (value.defaultAccountId != null && !isDocumentId(value.defaultAccountId))
      || !Array.isArray(value.reminderOffsetsDays)
      || value.reminderOffsetsDays.some((days) => !Number.isSafeInteger(days) || days < 0)
      || (value.note != null && typeof value.note !== "string")) throw invalid();
  const bill = {
    name, defaultAmountMinor: value.defaultAmountMinor, categoryId: value.categoryId,
    defaultAccountId: value.defaultAccountId ?? null, recurrence: recurrenceInput(value.recurrence),
    reminderOffsetsDays: value.reminderOffsetsDays,
    ...(value.note?.trim() ? { note: value.note.trim() } : {}),
  };
  if (exceedsLimits(bill, current)) throw invalid();
  return bill;
}

async function validateSelections(tx, spaceRef, currency, bill, previous) {
  const category = await tx.get(spaceRef.collection("categories").doc(bill.categoryId));
  if (category.get("type") !== "expense") throw invalid();
  if (category.get("archivedAt") && bill.categoryId !== previous?.categoryId) throw archived("La categoría", category);
  if (bill.defaultAccountId) {
    const account = await tx.get(spaceRef.collection("accounts").doc(bill.defaultAccountId));
    if (account.get("currency") !== currency) throw invalid();
    if (account.get("archivedAt") && bill.defaultAccountId !== previous?.defaultAccountId) throw archived("La cuenta", account);
  }
}

function createOccurrence(tx, spaceRef, billRef, bill, dueAt, key, now) {
  // IDs are independent of reservations, so a released cycle can get a new
  // occurrence without reusing the ID of a reanchored historical document.
  const ref = spaceRef.collection("billOccurrences").doc();
  tx.create(ref, {
    billId: billRef.id, dueAt, cycleDueAt: dueAt, amountMinor: bill.defaultAmountMinor,
    status: "scheduled", createdAt: now, updatedAt: now, schemaVersion: 2,
  });
  tx.create(billRef.collection("cycles").doc(key), { occurrenceId: ref.id });
  return ref.id;
}

async function createBill(tx, context, input) {
  const { spaceRef, currency, timezone, uid, now } = context;
  const bill = billInput(input.bill);
  const dueAt = parseDate(input.dueAt);
  if (bill.recurrence && +bill.recurrence.startsAt !== +dueAt) throw invalid();
  await validateSelections(tx, spaceRef, currency, bill);
  const billRef = spaceRef.collection("bills").doc();
  tx.create(billRef, {
    ...bill, currency, timezone, active: true, householdRevision: 1, createdBy: uid,
    createdAt: now, updatedAt: now, schemaVersion: 2,
  });
  const occurrenceId = createOccurrence(tx, spaceRef, billRef, bill, dueAt, civilDay(dueAt, timezone), now);
  return { billId: billRef.id, occurrenceId };
}

async function materialize(tx, context, billRef, bill, cycles) {
  if (!bill.active || !bill.recurrence) return { billId: billRef.id, occurrenceIds: [] };
  const { spaceRef, timezone, now, horizonEnd } = context;
  const dates = computeRecurrenceOccurrenceDates(storedRecurrence(bill.recurrence), { timezone, horizonEnd });
  const missing = new Map();
  for (const date of dates) {
    const key = civilDay(date, timezone);
    if (!cycles.byCycle.has(key) && !missing.has(key)) missing.set(key, date);
    if (missing.size === 50) break;
  }
  persistMissingCycles(tx, cycles);
  const occurrenceIds = Array.from(missing, ([key, dueAt]) =>
    createOccurrence(tx, spaceRef, billRef, bill, dueAt, key, now),
  );
  return { billId: billRef.id, occurrenceIds };
}

async function editBill(tx, context, billRef, current, cycles, input) {
  const { spaceRef, currency, timezone, now, startedAt, horizonEnd } = context;
  const { scope, reanchor, occurrenceId } = input;
  if ((current.householdRevision ?? 0) !== input.expectedRevision) throw stale();
  if (![undefined, "onlyFuture", "alsoNext"].includes(scope)
      || (reanchor !== undefined && typeof reanchor !== "boolean")) throw invalid();
  const selected = cycles.byId.get(occurrenceId);
  if (!selected) throw stale();
  const { occurrence, key: oldKey } = selected;
  if (input.expectedStatus !== undefined && occurrence.get("status") !== input.expectedStatus) throw stale();
  const updated = billInput(input.bill, current);
  const dueAt = parseDate(input.dueAt);
  const nextKey = civilDay(dueAt, timezone);
  const scheduled = occurrence.get("status") === "scheduled";
  if (reanchor && (!scheduled || !updated.recurrence || +updated.recurrence.startsAt !== +dueAt)) throw stale();
  if (!scheduled && +occurrence.get("dueAt").toDate() !== +dueAt) throw stale();
  if (!scheduled) updated.defaultAmountMinor = current.defaultAmountMinor;
  // La serie que sigue conserva su comienzo, y con él la cuenta de pagos.
  if (!reanchor && updated.recurrence && current.recurrence
      && !startsNewSeries(current.recurrence, updated.recurrence)) {
    updated.recurrence.startsAt = current.recurrence.startsAt.toDate();
  }
  const moving = reanchor && nextKey !== oldKey;
  if (moving && cycles.byCycle.has(nextKey)) throw occupied();
  if (!current.recurrence && updated.recurrence && !reanchor && nextKey !== oldKey) {
    // Restaurar la serie no debe resucitar otra cuota en el vencimiento
    // de la seleccionada si esta mantiene un ciclo histórico distinto.
    const firstDate = computeRecurrenceOccurrenceDates(updated.recurrence, { timezone, horizonEnd: dueAt })[0];
    if (firstDate) throw occupied();
  }
  await validateSelections(tx, spaceRef, currency, updated, current);

  const obsolete = [];
  if (scope && (updated.recurrence || current.recurrence)) {
    const generated = updated.recurrence
      ? computeRecurrenceOccurrenceDates(updated.recurrence, { timezone, horizonEnd }) : [];
    const keys = new Set(generated.map((date) => civilDay(date, timezone)));
    const today = civilDay(startedAt, timezone);
    const remaining = Array.from(cycles.byId.values())
      .filter((entry) => entry.occurrence.id !== occurrenceId
        && entry.occurrence.get("status") === "scheduled"
        && civilDay(entry.occurrence.get("dueAt").toDate(), timezone) > today
        && (!updated.recurrence || entry.occurrence.get("dueAt").toMillis() <= +horizonEnd))
      .sort((a, b) => a.occurrence.get("dueAt").toMillis() - b.occurrence.get("dueAt").toMillis());
    for (const entry of scope === "onlyFuture" ? remaining.slice(1) : remaining) {
      if (!keys.has(entry.key)) obsolete.push(entry);
    }
  }
  if (obsolete.length * 2 + cycles.missing.size > 450) throw stale();
  removeCycles(tx, cycles, obsolete);
  persistMissingCycles(tx, cycles, moving ? oldKey : undefined);
  if (moving) {
    if (!cycles.missing.has(oldKey)) tx.delete(cycles.reservations.doc(oldKey));
    tx.create(cycles.reservations.doc(nextKey), { occurrenceId });
  }
  tx.update(billRef, {
    ...updated, note: updated.note ?? FieldValue.delete(),
    householdRevision: input.expectedRevision + 1, updatedAt: now,
  });
  if (scheduled) {
    const retainedDate = occurrence.get("cycleDueAt") ?? occurrence.get("originalDueAt") ?? occurrence.get("dueAt");
    const needsOriginal = !occurrence.get("cycleDueAt") && !occurrence.get("originalDueAt")
      && oldKey === civilDay(retainedDate.toDate(), timezone);
    tx.update(occurrence.ref, {
      dueAt, amountMinor: updated.defaultAmountMinor, updatedAt: now,
      ...(moving ? { cycleDueAt: dueAt } : needsOriginal ? { cycleDueAt: retainedDate } : {}),
    });
  }
  return { billId: billRef.id, occurrenceId };
}

function stopRepeating(tx, context, billRef, bill, cycles, input) {
  const { timezone, now, startedAt } = context;
  const { expectedRevision, due } = input;
  if (!["keep", "skip"].includes(due)) throw invalid();
  if (!bill.recurrence || (bill.householdRevision ?? 0) !== expectedRevision) throw stale();
  // Lo que vence hoy o antes quizá se debe: solo se omite si la persona lo eligió.
  const today = civilDay(startedAt, timezone);
  const pending = Array.from(cycles.byId.values()).filter(({ occurrence }) => occurrence.get("status") === "scheduled");
  const isUpcoming = ({ occurrence }) => civilDay(occurrence.get("dueAt").toDate(), timezone) > today;
  const upcoming = pending.filter(isUpcoming);
  const omitted = due === "skip" ? pending.filter((entry) => !isUpcoming(entry)) : [];
  if (upcoming.length * 2 + omitted.length + cycles.missing.size > 450) throw stale();
  removeCycles(tx, cycles, upcoming);
  persistMissingCycles(tx, cycles);
  tx.update(billRef, { recurrence: null, householdRevision: expectedRevision + 1, updatedAt: now });
  for (const { occurrence } of omitted) tx.update(occurrence.ref, { status: "skipped", updatedAt: now });
  return { billId: billRef.id };
}

async function changePayment(tx, context, bill, cycles, occurrence, input) {
  const { spaceRef, uid, currency, now, startedAt } = context;
  const { action, transactionId, occurrenceId } = input;
  const status = occurrence.get("status");
  const linked = occurrence.get("linkedTransactionId");
  const transactions = spaceRef.collection("transactions");
  const references = await tx.get(transactions.where("billOccurrenceId", "==", occurrenceId));
  const active = references.docs.filter((document) => document.get("status") !== "void");
  if (action === "undo") {
    if (!isDocumentId(transactionId) || linked !== transactionId || status !== "paid") throw stale();
    const transaction = references.docs.find((document) => document.id === transactionId);
    if (!transaction || transaction.get("type") !== "expense"
        || !["posted", "void"].includes(transaction.get("status"))
        || active.some((document) => document.id !== transactionId)) throw stale();
    persistMissingCycles(tx, cycles);
    if (transaction.get("status") === "posted") {
      tx.update(transaction.ref, { status: "void", updatedAt: now, updatedBy: uid });
    }
    tx.update(occurrence.ref, {
      status: "scheduled", updatedAt: now, paidAt: FieldValue.delete(),
      paidFromAccountId: FieldValue.delete(), linkedTransactionId: FieldValue.delete(),
    });
    return { occurrenceId, transactionId };
  }
  if (status !== "scheduled" || linked || active.length > 0) throw stale();

  const amountMinor = occurrence.get("amountMinor");
  if ((input.expectedRevision !== undefined && input.expectedRevision !== (bill.householdRevision ?? 0))
      || (input.expectedAmountMinor !== undefined && input.expectedAmountMinor !== amountMinor)
      || (input.expectedDueAt !== undefined && +parseDate(input.expectedDueAt) !== occurrence.get("dueAt").toMillis())) {
    throw stale();
  }
  if (action === "skip") {
    persistMissingCycles(tx, cycles);
    tx.update(occurrence.ref, { status: "skipped", updatedAt: now });
    return { occurrenceId };
  }

  const accountId = input.accountId ?? bill.defaultAccountId ?? "unassigned";
  if (!amountIsValid(amountMinor) || !isDocumentId(accountId)) throw invalid();
  await validateSelections(tx, spaceRef, currency, { ...bill, defaultAccountId: accountId });
  const paidAt = input.paidAt == null ? startedAt : parseDate(input.paidAt);
  persistMissingCycles(tx, cycles);
  const transaction = transactions.doc();
  tx.create(transaction, {
    type: "expense", status: "posted", amountMinor, currency, occurredAt: paidAt,
    accountId, categoryId: bill.categoryId, payee: bill.name, billOccurrenceId: occurrenceId,
    ...(bill.recurrence ? { costNature: "fixed" } : {}),
    createdBy: uid, updatedBy: uid, createdAt: now, updatedAt: now, schemaVersion: 2,
  });
  tx.update(occurrence.ref, {
    status: "paid", paidAt, paidFromAccountId: accountId, linkedTransactionId: transaction.id, updatedAt: now,
  });
  return { occurrenceId, transactionId: transaction.id };
}

async function manageHouseholdBill(db, uid, input) {
  if (!uid) throw new HttpsError("unauthenticated", "Inicia sesión para continuar.");
  if (!actions.has(input?.action) || !isDocumentId(input.spaceId)) throw invalid();
  if (input.expectedActor !== undefined && input.expectedActor !== uid) throw forbidden();
  const { action, requestId } = input;
  const interactive = action !== "materialize";
  if (interactive && (typeof requestId !== "string" || !/^[a-zA-Z0-9-]{20,64}$/.test(requestId))) throw invalid();
  const spaceRef = db.collection("spaces").doc(input.spaceId);
  const receipt = interactive ? spaceRef.collection("billRequests").doc(hash([uid, requestId])) : null;
  const fingerprint = interactive ? hash(input) : null;
  const startedAt = new Date();
  const horizonEnd = new Date(+startedAt + 90 * 86_400_000);
  return db.runTransaction(async (tx) => {
    await assertAccountWritable(tx, db, uid);
    const [space, actor] = await tx.getAll(spaceRef, spaceRef.collection("members").doc(uid));
    const role = actor.get("role");
    if (space.get("type") !== "household" || space.get("deletionPending") || !["owner", "editor"].includes(role)
        || (role === "owner") !== (space.get("ownerId") === uid)) throw forbidden();
    const currency = space.get("baseCurrency");
    const timezone = space.get("timezone");
    if (!["COP", "USD", "EUR"].includes(currency) || typeof timezone !== "string") throw stale();
    const context = { spaceRef, currency, timezone, uid, startedAt, horizonEnd, now: FieldValue.serverTimestamp() };
    if (receipt) {
      const previous = await tx.get(receipt);
      if (previous.exists) {
        if (previous.get("fingerprint") !== fingerprint) {
          if (action === "create" && previous.get("action") === "create") {
            return { ...previous.get("result"), recovered: true };
          }
          throw invalid();
        }
        return previous.get("result");
      }
    }
    let result;
    if (action === "create") {
      result = await createBill(tx, context, input);
    } else {
      const { occurrenceId } = input;
      let billId = input.billId;
      if (action !== "materialize" && action !== "stopRepeating") {
        if (!isDocumentId(occurrenceId)) throw invalid();
        const occurrence = await tx.get(spaceRef.collection("billOccurrences").doc(occurrenceId));
        if (!occurrence.exists || (billId && occurrence.get("billId") !== billId)) throw stale();
        billId = occurrence.get("billId");
      }
      if (!isDocumentId(billId)) throw invalid();
      const billRef = spaceRef.collection("bills").doc(billId);
      const bill = (await tx.get(billRef)).data();
      if (!bill || bill.currency !== currency || bill.timezone !== timezone) throw stale();
      const cycles = await readCycles(tx, spaceRef, billRef, timezone);
      if (action === "materialize") return materialize(tx, context, billRef, bill, cycles);
      if (action === "stopRepeating") result = stopRepeating(tx, context, billRef, bill, cycles, input);
      else if (action === "edit") result = await editBill(tx, context, billRef, bill, cycles, input);
      else result = await changePayment(tx, context, bill, cycles, cycles.byId.get(occurrenceId).occurrence, input);
    }
    tx.create(receipt, { action, fingerprint, result, createdAt: context.now });
    return result;
  });
}

module.exports = { manageHouseholdBill };
