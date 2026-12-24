const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { deleteApp, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

if (!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? "")) {
  test("Pagos de Hogar requiere Firestore Emulator", { skip: true }, () => {});
} else {
  const projectId = "demo-easy-expenses-household";
  const app = initializeApp({ projectId }, "household-bills-test");
  const db = getFirestore(app);
  after(() => deleteApp(app));

  async function fixture() {
    const space = db.collection("spaces").doc(`household_${randomUUID()}`);
    await Promise.all([
      space.set({ type: "household", ownerId: "owner", timezone: "America/Bogota", baseCurrency: "COP" }),
      space.collection("members").doc("owner").set({ role: "owner" }),
      space.collection("members").doc("editor").set({ role: "editor" }),
      space.collection("categories").doc("internet").set({ type: "expense" }),
      space.collection("accounts").doc("unassigned").set({ currency: "COP" }),
    ]);
    const call = (action, fields, uid = "owner") => {
      const { manageHouseholdBill } = require("./index");
      return manageHouseholdBill.run({
        auth: { uid },
        data: { action, spaceId: space.id, requestId: randomUUID(), ...fields },
      });
    };
    return { space, call };
  }

  const dueAt = "2026-12-05T02:00:00.000Z";
  const bill = { name: "Internet", defaultAmountMinor: 85000, categoryId: "internet", reminderOffsetsDays: [] };
  const recurrence = { frequency: "weekly", interval: 1, startsAt: dueAt, count: 2 };

  test("los textos y recordatorios tienen los topes de Personal, sin bloquear un pago anterior a ellos", async () => {
    const { space, call } = await fixture();
    const limits = { name: "n".repeat(200), note: "t".repeat(1000), reminderOffsetsDays: Array(10).fill(1) };
    const over = { name: "n".repeat(201), note: "t".repeat(1001), reminderOffsetsDays: Array(11).fill(1) };
    const created = await call("create", { bill: { ...bill, ...limits }, dueAt });
    const billRef = space.collection("bills").doc(created.billId);
    for (const [field, value] of Object.entries(over)) {
      await assert.rejects(call("create", { bill: { ...bill, [field]: value }, dueAt }), { code: "invalid-argument" });
    }

    await billRef.update(over);
    const edit = (revision, changes) => call("edit", {
      ...created, dueAt, expectedRevision: revision, bill: { ...bill, ...over, ...changes },
    });
    await edit(1, { defaultAmountMinor: 90000 });
    assert.equal((await billRef.get()).get("defaultAmountMinor"), 90000);
    for (const changes of [
      { name: "x".repeat(201) }, { note: "x".repeat(1001) }, { reminderOffsetsDays: Array(11).fill(2) },
    ]) await assert.rejects(edit(2, changes), { code: "invalid-argument" });
    await edit(2, limits);
    assert.equal((await billRef.get()).get("name"), limits.name);
  });

  test("un reintento de creación y dos materializaciones conservan una cuota por día civil", async () => {
    const { space, call } = await fixture();
    const input = { requestId: randomUUID(), bill: { ...bill, recurrence }, dueAt };
    const [created, replay] = await Promise.all([call("create", input), call("create", input)]);
    assert.deepEqual(replay, created);
    const recovered = await call("create", { ...input, bill: { ...input.bill, name: "New draft" } });
    assert.deepEqual(recovered, { ...created, recovered: true });
    assert.equal((await space.collection("bills").get()).size, 1);
    await Promise.all([
      call("materialize", { billId: created.billId }),
      call("materialize", { billId: created.billId }, "editor"),
    ]);
    const cuotas = await space.collection("billOccurrences").get();
    assert.equal(cuotas.size, 2);
    assert.equal(cuotas.docs.filter((doc) => doc.id === created.occurrenceId).length, 1);
    const reservations = await space.collection("bills").doc(created.billId).collection("cycles").get();
    assert.deepEqual(reservations.docs.map((doc) => doc.id), ["2026-12-04", "2026-12-11"]);
  });

  test("reanclar durante materialización no reclama dos veces el ciclo de destino", async () => {
    const { space, call } = await fixture();
    const created = await call("create", { bill: { ...bill, recurrence }, dueAt });
    const target = "2026-12-12T02:00:00.000Z";
    const edit = {
      ...created, expectedRevision: 1, dueAt: target, reanchor: true, scope: "alsoNext",
      bill: { ...bill, recurrence: { ...recurrence, startsAt: target } },
    };
    const [change, generated] = await Promise.allSettled([
      call("edit", edit), call("materialize", { billId: created.billId }, "editor"),
    ]);
    assert.equal(generated.status, "fulfilled");
    if (change.status === "rejected") assert.equal(change.reason.code, "already-exists");
    const byBill = space.collection("bills").doc(created.billId);
    const targetReservation = await byBill.collection("cycles").doc("2026-12-11").get();
    assert.equal(targetReservation.exists, true);
    const occurrences = await space.collection("billOccurrences").get();
    assert.equal(occurrences.docs.filter((doc) => +doc.get("cycleDueAt").toDate() === +new Date(target)).length, 1);
    assert.equal(occurrences.docs.some((doc) => doc.id === created.occurrenceId), true);
    if (change.status === "fulfilled") {
      assert.equal(targetReservation.get("occurrenceId"), created.occurrenceId);
      await assert.rejects(call("edit", edit), { code: "failed-precondition" });
    }
  });

  test("sin reservas, una cuota histórica duplicada bloquea sin cambiar los registros", async () => {
    const { space, call } = await fixture();
    const billRef = space.collection("bills").doc("historical");
    const cuotas = space.collection("billOccurrences");
    await billRef.set({ ...bill, active: true, currency: "COP", timezone: "America/Bogota" });
    const data = { billId: billRef.id, dueAt: new Date(dueAt), amountMinor: 85000, status: "scheduled" };
    await Promise.all([cuotas.doc("legacy").set(data), cuotas.doc("duplicate").set(data)]);
    await assert.rejects(call("pay", { occurrenceId: "legacy" }), { code: "failed-precondition" });
    assert.equal((await cuotas.get()).size, 2);
    assert.equal((await cuotas.doc("legacy").get()).get("status"), "scheduled");
    assert.equal((await billRef.collection("cycles").get()).size, 0);
  });

  test("mover solo el vencimiento conserva la reserva y no recrea la cuota", async () => {
    const { space, call } = await fixture();
    const created = await call("create", { bill: { ...bill, recurrence }, dueAt });
    const moved = "2026-12-08T02:00:00.000Z";
    await call("edit", {
      ...created, dueAt: moved, expectedRevision: 1, expectedStatus: "scheduled",
      bill: { ...bill, recurrence: { ...recurrence, startsAt: moved } },
    });
    await call("materialize", { billId: created.billId });
    const reservations = await space.collection("bills").doc(created.billId).collection("cycles").get();
    assert.deepEqual(reservations.docs.map((doc) => doc.id), ["2026-12-04", "2026-12-11"]);
    assert.equal(reservations.docs[0].get("occurrenceId"), created.occurrenceId);
    const occurrence = await space.collection("billOccurrences").doc(created.occurrenceId).get();
    assert.equal(occurrence.get("dueAt").toDate().toISOString(), moved);
  });

  test("quitar y restaurar la repetición conserva la próxima y recupera las que quitó el sistema", async () => {
    const { space, call } = await fixture();
    const firstDate = new Date(Date.now() + 86_400_000).toISOString();
    const rule = { frequency: "weekly", interval: 1, startsAt: firstDate, count: 4 };
    const created = await call("create", { bill: { ...bill, recurrence: rule }, dueAt: firstDate });
    await call("materialize", { billId: created.billId });
    await call("edit", {
      ...created, dueAt: firstDate, expectedRevision: 1, scope: "onlyFuture",
      bill: { ...bill, recurrence: null },
    });
    const occurrences = space.collection("billOccurrences").orderBy("dueAt");
    const beforeRestore = await occurrences.get();
    assert.deepEqual(beforeRestore.docs.map((doc) => doc.get("status")), ["scheduled", "scheduled"]);
    const cycles = space.collection("bills").doc(created.billId).collection("cycles");
    assert.equal((await cycles.get()).size, 2);
    await call("edit", {
      ...created, dueAt: firstDate, expectedRevision: 2,
      bill: { ...bill, recurrence: rule },
    });
    await call("materialize", { billId: created.billId });
    const afterRestore = await occurrences.get();
    assert.deepEqual(afterRestore.docs.map((doc) => doc.get("status")), Array(4).fill("scheduled"));
    assert.deepEqual(afterRestore.docs.slice(0, 2).map((doc) => doc.id), beforeRestore.docs.map((doc) => doc.id));
    assert.equal((await cycles.get()).size, 4);
  });

  test("cambiar la repetición no quita lo que vence hoy o antes ni lo cuenta como el siguiente", async () => {
    for (const [scope, kept] of [["alsoNext", 0], ["onlyFuture", 1]]) {
      const { space, call, ids, billId, billRef, at } = await repeating();
      const rule = (await billRef.get()).get("recurrence");
      // La cuota de hoy, movida al último instante del día, sigue venciendo hoy.
      const today = space.collection("billOccurrences").doc(ids[3]);
      await today.update({ dueAt: new Date(+new Date(at(0)) + 86_399_000) });
      await call("edit", {
        billId, occurrenceId: ids[2], dueAt: at(-1), expectedRevision: 1, scope,
        bill: { ...bill, recurrence: {
          frequency: "weekly", interval: 1, count: 3, startsAt: rule.startsAt.toDate().toISOString(),
        } },
      });
      const left = await space.collection("billOccurrences").orderBy("dueAt").get();
      assert.deepEqual(left.docs.map((doc) => doc.id), ids.slice(0, 4 + kept));
      assert.deepEqual(left.docs.map((doc) => doc.get("status")),
        ["paid", "skipped", "scheduled", "scheduled", "scheduled"].slice(0, 4 + kept));
    }
  });

  test("editar conserva el comienzo de la serie, y otra frecuencia empieza en la fecha recibida sin crear vencidos", async () => {
    const { space, call, ids, billId, billRef, at } = await repeating();
    const edit = (revision, recurrence) => call("edit", {
      billId, occurrenceId: ids[2], dueAt: at(-1), expectedRevision: revision, scope: "alsoNext",
      bill: { ...bill, recurrence: { frequency: "weekly", interval: 1, count: 6, startsAt: at(-1), ...recurrence } },
    });
    await edit(1, {});
    assert.equal((await billRef.get()).get("recurrence").startsAt.toDate().toISOString(), at(-3));

    await edit(2, { interval: 2, count: 3, startsAt: at(1) });
    await call("materialize", { billId });
    const cuotas = await space.collection("billOccurrences").orderBy("dueAt").get();
    assert.deepEqual(cuotas.docs.map((doc) => doc.get("dueAt").toDate().toISOString()),
      [-3, -2, -1, 0, 1, 3, 5].map(at));
  });

  test("un gasto histórico activo impide pagar de nuevo una cuota programada", async () => {
    const { space, call } = await fixture();
    const { occurrenceId } = await call("create", { bill, dueAt });
    const transactions = space.collection("transactions");
    await transactions.doc("legacy").set({ type: "expense", status: "posted", billOccurrenceId: occurrenceId });
    await assert.rejects(call("pay", { occurrenceId }), { code: "failed-precondition" });
    assert.equal((await transactions.get()).size, 1);
    assert.equal((await space.collection("billOccurrences").doc(occurrenceId).get()).get("status"), "scheduled");
  });

  test("solo el gasto de un pago que se repite queda marcado como repetido", async () => {
    const { space, call } = await fixture();
    for (const [input, expected] of [[bill, undefined], [{ ...bill, recurrence }, "fixed"]]) {
      const { occurrenceId } = await call("create", { bill: input, dueAt });
      const { transactionId } = await call("pay", { occurrenceId });
      const paid = await space.collection("transactions").doc(transactionId).get();
      assert.equal(paid.get("costNature"), expected);
    }
  });

  test("deshacer reabre la cuota si su único gasto vinculado ya está anulado", async () => {
    const { space, call } = await fixture();
    const { occurrenceId } = await call("create", { bill, dueAt });
    const { transactionId } = await call("pay", { occurrenceId });
    await space.collection("transactions").doc(transactionId).update({ status: "void" });
    await call("undo", { occurrenceId, transactionId });
    const occurrence = await space.collection("billOccurrences").doc(occurrenceId).get();
    assert.equal(occurrence.get("status"), "scheduled");
    assert.equal(occurrence.get("linkedTransactionId"), undefined);
  });

  const statusOf = async (space, occurrenceId) =>
    (await space.collection("billOccurrences").doc(occurrenceId).get()).get("status");

  test("omitir una cuota la cierra una sola vez, sin crear un gasto, y su fecha no reaparece", async () => {
    const { space, call } = await fixture();
    const created = await call("create", { bill: { ...bill, recurrence }, dueAt });
    const skip = { occurrenceId: created.occurrenceId, expectedRevision: 1, requestId: randomUUID() };
    const result = await call("skip", skip, "editor");
    assert.deepEqual(result, { occurrenceId: created.occurrenceId });
    assert.deepEqual(await call("skip", skip, "editor"), result);
    await assert.rejects(call("skip", { ...skip, requestId: randomUUID() }), { code: "failed-precondition" });
    assert.equal(await statusOf(space, created.occurrenceId), "skipped");
    assert.equal((await space.collection("transactions").get()).size, 0);
    await call("materialize", { billId: created.billId });
    const cuotas = await space.collection("billOccurrences").orderBy("dueAt").get();
    assert.deepEqual(cuotas.docs.map((doc) => doc.get("status")), ["skipped", "scheduled"]);
  });

  test("omitir exige permiso de edición, una cuota pendiente y la revisión vigente", async () => {
    const { space, call } = await fixture();
    const { billId, occurrenceId } = await call("create", { bill, dueAt });
    await space.collection("members").doc("viewer").set({ role: "viewer" });
    await assert.rejects(call("skip", { occurrenceId, expectedRevision: 1 }, "viewer"), { code: "permission-denied" });
    await call("edit", {
      billId, occurrenceId, dueAt, expectedRevision: 1, bill: { ...bill, defaultAmountMinor: 90000 },
    });
    await assert.rejects(call("skip", { occurrenceId, expectedRevision: 1 }), { code: "failed-precondition" });
    assert.equal(await statusOf(space, occurrenceId), "scheduled");
    await call("pay", { occurrenceId, expectedRevision: 2 });
    await assert.rejects(call("skip", { occurrenceId, expectedRevision: 2 }), { code: "failed-precondition" });
    assert.equal(await statusOf(space, occurrenceId), "paid");
  });

  // Seis cuotas semanales: tres con fecha pasada, la de hoy y dos futuras.
  async function repeating() {
    const { space, call } = await fixture();
    const day = 86_400_000;
    // Medianoche de hoy en Bogotá.
    const today = Math.floor((Date.now() - 5 * 3_600_000) / day) * day + 5 * 3_600_000;
    const at = (weeks) => new Date(today + weeks * 7 * day).toISOString();
    const rule = { frequency: "weekly", interval: 1, startsAt: at(-3), count: 6 };
    const created = await call("create", { bill: { ...bill, recurrence: rule }, dueAt: at(-3) });
    await call("materialize", { billId: created.billId });
    const cuotas = space.collection("billOccurrences").orderBy("dueAt");
    const ids = (await cuotas.get()).docs.map((doc) => doc.id);
    await call("pay", { occurrenceId: ids[0] });
    await call("skip", { occurrenceId: ids[1] });
    return {
      space, call, ids, billId: created.billId, billRef: space.collection("bills").doc(created.billId),
      at, statuses: async () => (await cuotas.get()).docs.map((doc) => doc.get("status")),
    };
  }

  for (const [due, expected] of [["keep", "scheduled"], ["skip", "skipped"]]) {
    test(`dejar de repetir (${due}) quita lo posterior a hoy y no toca lo pagado ni lo omitido`, async () => {
      const { call, billId, billRef, statuses } = await repeating();
      assert.deepEqual(await statuses(), ["paid", "skipped", "scheduled", "scheduled", "scheduled", "scheduled"]);
      const input = { billId, expectedRevision: 1, due, requestId: randomUUID() };
      const result = await call("stopRepeating", input, "editor");
      assert.deepEqual(result, { billId });
      const after = ["paid", "skipped", expected, expected];
      assert.deepEqual(await statuses(), after);
      const stopped = (await billRef.get()).data();
      assert.equal(stopped.recurrence, null);
      assert.equal(stopped.householdRevision, 2);
      assert.equal(stopped.active, true);
      assert.equal(stopped.name, bill.name);

      assert.deepEqual(await call("stopRepeating", input, "editor"), result);
      assert.equal((await billRef.get()).get("householdRevision"), 2);
      await call("materialize", { billId });
      assert.deepEqual(await statuses(), after);
    });
  }

  test("dejar de repetir exige permiso, la revisión vigente y una elección válida", async () => {
    const { space, call, billId, billRef, statuses } = await repeating();
    const before = await statuses();
    await space.collection("members").doc("viewer").set({ role: "viewer" });
    const input = { billId, expectedRevision: 1, due: "skip" };
    await assert.rejects(call("stopRepeating", input, "viewer"), { code: "permission-denied" });
    await assert.rejects(call("stopRepeating", { ...input, expectedRevision: 0 }), { code: "failed-precondition" });
    await assert.rejects(call("stopRepeating", { ...input, expectedRevision: undefined }), { code: "failed-precondition" });
    await assert.rejects(call("stopRepeating", { ...input, due: "all" }), { code: "invalid-argument" });
    assert.deepEqual(await statuses(), before);
    assert.equal((await billRef.get()).get("householdRevision"), 1);

    await call("stopRepeating", input);
    await assert.rejects(call("stopRepeating", { ...input, expectedRevision: 2 }), { code: "failed-precondition" });
  });

  test("dejar de repetir mientras se generan cuotas no deja ninguna pendiente", async () => {
    const { space, call } = await fixture();
    const first = new Date(Date.now() + 86_400_000).toISOString();
    const rule = { frequency: "weekly", interval: 1, startsAt: first };
    for (let round = 0; round < 5; round += 1) {
      const { billId } = await call("create", { bill: { ...bill, recurrence: rule }, dueAt: first });
      await Promise.all([
        call("materialize", { billId }),
        call("stopRepeating", { billId, expectedRevision: 1, due: "keep" }),
        call("materialize", { billId }, "editor"),
      ]);
      await call("materialize", { billId });
      const cuotas = await space.collection("billOccurrences").where("billId", "==", billId).get();
      assert.equal(cuotas.size, 0);
    }
  });

  test("pagar con una cuenta o una categoría archivada dice cuál es y no guarda nada", async () => {
    const { space, call } = await fixture();
    const account = space.collection("accounts").doc("nequi");
    const category = space.collection("categories").doc("internet");
    await Promise.all([account.set({ name: "Nequi", currency: "COP" }), category.update({ name: "Servicios" })]);
    const { occurrenceId } = await call("create", { bill: { ...bill, defaultAccountId: account.id }, dueAt });
    await account.update({ archivedAt: new Date() });
    await assert.rejects(call("pay", { occurrenceId }), {
      code: "invalid-argument", message: "La cuenta Nequi está archivada. Edita el pago y elige otra.",
    });
    await category.update({ archivedAt: new Date() });
    await assert.rejects(call("pay", { occurrenceId }), {
      code: "invalid-argument", message: "La categoría Servicios está archivada. Edita el pago y elige otra.",
    });
    assert.equal(await statusOf(space, occurrenceId), "scheduled");
    assert.equal((await space.collection("transactions").get()).size, 0);
  });

  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "";
  const functionsHost = process.env.FUNCTIONS_EMULATOR_HOST ?? "";
  const hasCallable = [authHost, functionsHost].every((host) => /^127\.0\.0\.1:\d+$/.test(host));
  test("el callable usa el token y aplica el rol vigente", { skip: !hasCallable }, async () => {
    const { space } = await fixture();
    const signup = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true }),
    });
    assert.equal(signup.status, 200);
    const { localId, idToken } = await signup.json();
    const member = space.collection("members").doc(localId);
    const send = (token, data) => fetch(`http://${functionsHost}/${projectId}/us-central1/manageHouseholdBill`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ data }),
    });
    const data = { action: "create", spaceId: space.id, requestId: randomUUID(), bill, dueAt };
    assert.equal((await send(undefined, data)).status, 401);
    await member.set({ role: "editor" });
    const created = await send(idToken, data);
    assert.equal(created.status, 200, await created.clone().text());
    const { result } = await created.json();
    assert.equal((await space.collection("bills").doc(result.billId).get()).get("createdBy"), localId);
    await member.update({ role: "viewer" });
    assert.equal((await send(idToken, data)).status, 403);
    await member.delete();
    assert.equal((await send(idToken, data)).status, 403);
  });

  test("dos pagos concurrentes dejan un único gasto; reintentar tras deshacer no vuelve a pagar", async () => {
    const { space, call } = await fixture();
    const { occurrenceId } = await call("create", { bill, dueAt });
    const operations = [
      { occurrenceId, requestId: randomUUID() },
      { occurrenceId, requestId: randomUUID() },
    ];
    const roles = ["owner", "editor"];
    const attempts = await Promise.allSettled(operations.map((input, i) => call("pay", input, roles[i])));
    assert.equal(attempts.filter((attempt) => attempt.status === "fulfilled").length, 1);
    const winner = attempts.findIndex((attempt) => attempt.status === "fulfilled");
    const paid = attempts[winner].value;
    const undo = { occurrenceId, transactionId: paid.transactionId };
    const reversals = await Promise.allSettled([call("undo", undo), call("undo", undo, "editor")]);
    assert.equal(reversals.filter((attempt) => attempt.status === "fulfilled").length, 1);
    assert.deepEqual(await call("pay", operations[winner], roles[winner]), paid);
    const gastos = await space.collection("transactions").get();
    assert.equal(gastos.size, 1);
    assert.equal(gastos.docs[0].get("status"), "void");
    const cuota = await space.collection("billOccurrences").doc(occurrenceId).get();
    assert.equal(cuota.get("status"), "scheduled");
    assert.equal(cuota.get("linkedTransactionId"), undefined);
  });
}
