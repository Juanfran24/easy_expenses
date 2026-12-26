const assert = require("node:assert/strict");
const { createHash, randomBytes, randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setTimeout: delay } = require("node:timers/promises");
const { deleteApp, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { DocumentReference, Query, Timestamp, Transaction, getFirestore } = require("firebase-admin/firestore");

if (!/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? "")) {
  test("Eliminación de cuenta requiere Firestore Emulator", { skip: true }, () => {});
} else {
  const app = initializeApp({ projectId: "demo-easy-expenses-privacy" }, "privacy-test");
  const db = getFirestore(app);
  after(() => deleteApp(app));
  const joinedAt = new Date("2026-07-01T00:00:00.000Z");

  async function seedSpace(id, type, ownerId, extraMembers = [], index = true) {
    const space = db.collection("spaces").doc(id);
    const batch = db.batch();
    batch.set(space, { type, ownerId, name: id });
    for (const [uid, role] of [[ownerId, "owner"], ...extraMembers]) {
      batch.set(space.collection("members").doc(uid), { role, joinedAt, displayNameSnapshot: uid });
      if (index) batch.set(db.doc(`users/${uid}/spaceRefs/${id}`), { role });
    }
    await batch.commit();
  }

  const seedInvite = (spaceId, issuedBy, usedBy) => db.collection("spaceInvites").doc(`${spaceId}-${usedBy}`)
    .set({ spaceId, role: "editor", issuedBy, status: "used", usedBy });

  // Billed reads: one per returned document, with a minimum of one per query.
  async function countReads(t, run) {
    let reads = 0;
    const methods = [[Transaction, "get"], [Transaction, "getAll"], [Query, "get"], [DocumentReference, "get"]];
    const mocks = methods.map(([type, name]) => {
      const original = type.prototype[name];
      return t.mock.method(type.prototype, name, async function (...args) {
        const result = await original.apply(this, args);
        reads += Math.max(1, (result.docs ?? result).length ?? 1);
        return result;
      });
    });
    try {
      return { result: await run(), reads };
    } finally {
      for (const { mock } of mocks) mock.restore();
    }
  }

  test("la vista previa combina Personales históricos, Hogar sin índice y legado por UID sin tocar datos", async () => {
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const uid = `private-${randomUUID()}`;
    const other = `other-${randomUUID()}`;
    const oldPersonal = `old-${uid}`;
    const solo = `solo-${uid}`;
    const shared = `shared-${uid}`;
    const unrelated = `unrelated-${uid}`;
    await Promise.all([
      seedSpace(`personal_${uid}`, "personal", uid),
      seedSpace(oldPersonal, "personal", uid, [], false),
      seedSpace(solo, "household", uid, [], false),
      seedSpace(shared, "household", uid, [["zoe", "editor"], ["ana", "viewer"]]),
      seedSpace(unrelated, "household", other),
      db.doc(`users/${uid}/spaceRefs/${unrelated}`).set({ role: "editor" }),
      db.doc(`transactions/${uid}`).set({ userId: uid }),
      db.doc(`payments/${uid}`).set({ userId: uid }),
      db.doc(`categories/${other}`).set({ userId: other, email: "same@example.test" }),
      db.doc(`categories/orphan-${uid}`).set({ email: "same@example.test" }),
    ]);
    const preview = await previewAccountDeletion(db, uid);
    assert.equal(preview.personalCount, 2);
    assert.equal(preview.legacyCount, 2);
    assert.deepEqual(preview.households.map(({ spaceId, action, successor }) => [spaceId, action, successor?.uid]), [
      [shared, "transfer", "ana"], [solo, "close", undefined],
    ]);
    assert.match(preview.confirmation, /^[a-f0-9]{64}$/);
    assert.equal((await db.doc(`spaces/${shared}`).get()).get("ownerId"), uid);
    assert.equal((await db.doc(`spaces/${solo}/members/${uid}`).get()).exists, true);
    assert.equal((await db.doc(`transactions/${uid}`).get()).exists, true);
    assert.equal((await db.doc(`users/${uid}/spaceRefs/${solo}`).get()).exists, false);
  });

  test("una contradicción en la propiedad bloquea la vista previa de borrado", async () => {
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const uid = `private-${randomUUID()}`;
    const spaceId = `broken-${uid}`;
    await seedSpace(spaceId, "household", uid);
    await db.doc(`spaces/${spaceId}/members/${uid}`).update({ role: "editor" });
    await assert.rejects(previewAccountDeletion(db, uid), { code: "failed-precondition" });
    assert.equal((await db.doc(`spaces/${spaceId}`).get()).get("ownerId"), uid);
  });

  for (const evidence of ["la invitación", "el índice"]) {
    test(`una membresía sin raíz queda pendiente de revisión aunque solo la conserve ${evidence}`, async () => {
      const { previewAccountDeletion } = require("./accountDeletionPreview");
      const uid = randomUUID();
      const spaceId = `orphan-${uid}`;
      const orphan = db.doc(`spaces/${spaceId}/members/${uid}`);
      await orphan.set({ role: "viewer", displayNameSnapshot: "Identidad sintética", joinedAt });
      if (evidence === "el índice") await db.doc(`users/${uid}/spaceRefs/${spaceId}`).set({ role: "viewer" });
      else await seedInvite(spaceId, randomUUID(), uid);

      await assert.rejects(previewAccountDeletion(db, uid), { code: "failed-precondition" });
      assert.equal((await orphan.get()).exists, true);
    });
  }

  test("una membresía sin ningún rastro detiene el borrado antes de eliminar datos", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { processAccountDeletion } = require("./accountDeletionWorker");
    const uid = randomUUID();
    const personal = db.doc(`spaces/personal_${uid}`);
    const orphan = db.doc(`spaces/untraced-${uid}/members/${uid}`);
    const auth = { deleteUser: async () => {} };
    await seedSpace(personal.id, "personal", uid);
    await orphan.set({ role: "viewer", displayNameSnapshot: "Identidad sintética", joinedAt });
    const { confirmation } = await manageAccountDeletion(db, { auth: { uid }, data: { action: "preview" } });
    const request = deletionRequest(uid, confirmation);
    const status = () => manageAccountDeletion(db, { data: { action: "status", receipt: request.data.receipt } });
    await manageAccountDeletion(db, request);

    await processAccountDeletion(db, auth, uid);
    assert.deepEqual(await status(), { status: "review" });
    assert.equal((await personal.get()).exists, true);
    await orphan.delete();
    await processAccountDeletion(db, auth, uid, { resumeReview: true });
    assert.deepEqual(await status(), { status: "completed" });
    assert.equal((await personal.get()).exists, false);
  });

  test("sin índice, la invitación usada descubre a quien entró y a quien cedió la propiedad", async () => {
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const [creator, guest] = [randomUUID(), randomUUID()];
    const handedOver = `handed-over-${creator}`;
    const joined = `joined-${creator}`;
    await Promise.all([
      seedSpace(handedOver, "household", guest, [[creator, "editor"]], false),
      seedSpace(joined, "household", creator, [[guest, "viewer"]], false),
      seedInvite(handedOver, creator, guest),
      seedInvite(joined, creator, guest),
    ]);
    const actions = async (uid) => (await previewAccountDeletion(db, uid)).households
      .map(({ spaceId, action }) => [spaceId, action]);
    assert.deepEqual(await actions(creator), [[handedOver, "leave"], [joined, "transfer"]]);
    assert.deepEqual(await actions(guest), [[handedOver, "transfer"], [joined, "leave"]]);
  });

  function deletionRequest(uid, confirmation, authTime = Math.floor(Date.now() / 1000)) {
    return {
      auth: { uid, token: { auth_time: authTime } },
      data: { action: "request", confirmation, receipt: randomBytes(32).toString("hex") },
    };
  }

  test("una sesión antigua no acepta el borrado ni publica un estado", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const uid = randomUUID();
    const spaceId = `solo-${uid}`;
    await seedSpace(spaceId, "household", uid);
    const { confirmation } = await previewAccountDeletion(db, uid);
    const request = deletionRequest(uid, confirmation, Math.floor(Date.now() / 1000) - 600);
    await assert.rejects(manageAccountDeletion(db, request), { code: "unauthenticated" });
    assert.equal((await db.doc(`spaces/${spaceId}/members/${uid}`).get()).exists, true);
    await assert.rejects(manageAccountDeletion(db, {
      data: { action: "status", receipt: request.data.receipt },
    }), { code: "not-found" });
  });

  test("una incorporación invalida la confirmación de cierre", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const uid = randomUUID();
    const spaceId = `solo-${uid}`;
    await seedSpace(spaceId, "household", uid);
    const before = await previewAccountDeletion(db, uid);
    const guest = randomUUID();
    await db.doc(`spaces/${spaceId}/members/${guest}`).set({
      role: "viewer", displayNameSnapshot: "Invitada", joinedAt,
    });

    await assert.rejects(manageAccountDeletion(db, deletionRequest(uid, before.confirmation)), {
      code: "failed-precondition",
    });
    assert.equal((await db.doc(`spaces/${spaceId}`).get()).get("ownerId"), uid);
    const current = await previewAccountDeletion(db, uid);
    assert.equal(current.households[0].action, "transfer");
    assert.equal(current.households[0].successor.uid, guest);
  });

  test("confirmaciones concurrentes con el mismo comprobante transfieren una sola vez", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const uid = randomUUID();
    const next = randomUUID();
    const spaceId = `shared-${uid}`;
    await seedSpace(spaceId, "household", uid, [[next, "viewer"]], false);
    const { confirmation } = await previewAccountDeletion(db, uid);
    const request = deletionRequest(uid, confirmation);
    const results = await Promise.all([manageAccountDeletion(db, request), manageAccountDeletion(db, request)]);

    assert.deepEqual(results, [{ status: "pending" }, { status: "pending" }]);
    assert.equal((await db.doc(`spaces/${spaceId}`).get()).get("ownerId"), next);
    assert.equal((await db.doc(`spaces/${spaceId}/members/${uid}`).get()).exists, false);
    assert.equal((await db.doc(`users/${next}/spaceRefs/${spaceId}`).get()).get("role"), "owner");
    assert.deepEqual(await manageAccountDeletion(db, {
      data: { action: "status", receipt: request.data.receipt },
    }), { status: "pending" });
    await assert.rejects(manageAccountDeletion(db, deletionRequest(uid, confirmation)), { code: "already-exists" });
  });

  test("una cuenta con eliminación aceptada no puede crear un Hogar ni aceptar una invitación", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { manageHousehold } = require("./householdMembership");
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const uid = randomUUID();
    const owner = randomUUID();
    const spaceId = `invite-${owner}`;
    await seedSpace(spaceId, "household", owner);
    const invite = await manageHousehold(db, owner, { action: "createInvite", spaceId, role: "viewer" });

    const { confirmation } = await previewAccountDeletion(db, uid);
    await manageAccountDeletion(db, deletionRequest(uid, confirmation));
    await assert.rejects(manageHousehold(db, uid, {
      action: "createHousehold", requestId: "01234567890123456789", name: "Sintético",
      baseCurrency: "COP", timezone: "America/Bogota",
    }), { code: "failed-precondition" });
    await assert.rejects(manageHousehold(db, uid, { action: "acceptInvite", code: invite.code }), {
      code: "failed-precondition",
    });
    assert.equal((await db.doc(`spaces/${spaceId}/members/${uid}`).get()).exists, false);
  });

  test("la revisión privilegiada solo reanuda un cierre que sigue correspondiendo a la confirmación", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { processAccountDeletion } = require("./accountDeletionWorker");
    const uid = randomUUID();
    const other = randomUUID();
    const spaceId = `review-${uid}`;
    const account = db.doc(`spaces/${spaceId}/accounts/retained`);
    const member = db.doc(`spaces/${spaceId}/members/${other}`);
    const auth = { deleteUser: async () => {} };
    await seedSpace(spaceId, "household", uid);
    await account.set({ openingBalanceMinor: 1500 });
    const { confirmation } = await manageAccountDeletion(db, { auth: { uid }, data: { action: "preview" } });
    const request = deletionRequest(uid, confirmation);
    const status = () => manageAccountDeletion(db, { data: { action: "status", receipt: request.data.receipt } });
    await manageAccountDeletion(db, request);
    await member.set({ role: "viewer", joinedAt });

    await processAccountDeletion(db, auth, uid);
    assert.deepEqual(await status(), { status: "review" });
    await processAccountDeletion(db, auth, uid, { resumeReview: true });
    assert.deepEqual(await status(), { status: "review" });
    assert.equal((await account.get()).get("openingBalanceMinor"), 1500);
    await member.delete();
    await processAccountDeletion(db, auth, uid, { resumeReview: true });
    assert.deepEqual(await status(), { status: "completed" });
  });

  test("el comprobante caduca a los 90 días y el registro de borrado cubre las copias de 30 días", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { previewAccountDeletion } = require("./accountDeletionPreview");
    const { processAccountDeletion } = require("./accountDeletionWorker");
    const uid = randomUUID();
    await seedSpace(`retention-${uid}`, "personal", uid);
    const { confirmation } = await previewAccountDeletion(db, uid);
    const request = deletionRequest(uid, confirmation);
    const status = () => manageAccountDeletion(db, { data: { action: "status", receipt: request.data.receipt } });
    await manageAccountDeletion(db, request);
    const before = Date.now();
    await processAccountDeletion(db, { deleteUser: async () => {} }, uid);

    assert.deepEqual(await status(), { status: "completed" });
    const receiptId = createHash("sha256").update(request.data.receipt).digest("hex");
    const receipt = await db.collection("accountDeletionReceipts").doc(receiptId).get();
    assert.ok(receipt.get("expiresAt"), "el comprobante completado debe tener expiresAt");
    const retentionDays = (receipt.get("expiresAt").toMillis() - before) / 86_400_000;
    assert.ok(retentionDays > 89.9 && retentionDays < 90.1, `retención inesperada: ${retentionDays}`);
    // The completed job doubles as the restore register: it must outlive 30-day backups plus margin.
    const blocker = await db.collection("accountDeletions").doc(uid).get();
    const blockerDays = (blocker.get("expiresAt").toMillis() - before) / 86_400_000;
    assert.ok(blockerDays > 36.9 && blockerDays < 37.1, `registro de restauración inesperado: ${blockerDays}`);

    await receipt.ref.update({ expiresAt: new Date(Date.now() - 1000) });
    await assert.rejects(status(), { code: "not-found" });
  });

  test("el trabajo reanuda un fallo antes de Auth y conserva importes y datos ajenos", {
    skip: !/^127\.0\.0\.1:\d+$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? ""),
  }, async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { processAccountDeletion } = require("./accountDeletionWorker");
    const uid = randomUUID();
    const other = randomUUID();
    const auth = getAuth(app);
    const email = `${uid}@example.test`;
    const personal = `old-${uid}`;
    const solo = `solo-${uid}`;
    const shared = `shared-${other}`;
    const expense = db.doc(`spaces/${shared}/transactions/retained`);
    const secondExpense = db.doc(`spaces/${shared}/transactions/same-payer`);
    const account = db.doc(`spaces/${shared}/accounts/cash`);
    const before = Timestamp.fromMillis(Date.now() - 60_000);
    const audit = db.doc(`spaces/${shared}/membershipAudit/prior-exit`);
    const ownLegacy = db.doc(`categories/own-${uid}`);
    const otherLegacy = db.doc(`categories/other-${uid}`);
    await Promise.all([
      auth.createUser({ uid, email }),
      seedSpace(personal, "personal", uid, [], false),
      seedSpace(solo, "household", uid, [], false),
      seedSpace(shared, "household", other),
      expense.set({ amountMinor: 7200, status: "posted", createdBy: uid, updatedBy: other, paidByMemberId: uid, updatedAt: before }),
      secondExpense.set({ amountMinor: 200, createdBy: other, updatedBy: uid, paidByMemberId: uid, updatedAt: before }),
      account.set({ name: "Efectivo", createdBy: uid, updatedAt: before }),
      audit.set({ actorUid: other, action: "removeMember", memberUid: uid }),
      db.doc(`spaces/${personal}/accounts/preserved-until-request`).set({ openingBalanceMinor: 100 }),
      db.doc(`spaces/${solo}/bills/nested/cycles/2026-12`).set({ amountMinor: 500 }),
      ownLegacy.set({ userId: uid }),
      otherLegacy.set({ userId: other, email }),
    ]);
    const { confirmation } = await manageAccountDeletion(db, { auth: { uid }, data: { action: "preview" } });
    const request = deletionRequest(uid, confirmation);
    await manageAccountDeletion(db, request);
    const status = () => manageAccountDeletion(db, { data: { action: "status", receipt: request.data.receipt } });

    await assert.rejects(processAccountDeletion(db, {
      deleteUser: async () => { throw new Error("fallo temporal sintético"); },
    }, uid), /fallo temporal sintético/);
    assert.deepEqual(await status(), { status: "pending" });
    assert.equal((await auth.getUser(uid)).uid, uid);
    assert.equal((await ownLegacy.get()).exists, false);
    assert.equal((await db.doc(`spaces/${solo}/bills/nested/cycles/2026-12`).get()).exists, false);

    await processAccountDeletion(db, auth, uid);
    await processAccountDeletion(db, auth, uid);
    assert.deepEqual(await status(), { status: "completed" });
    await assert.rejects(auth.getUser(uid), { code: "auth/user-not-found" });
    assert.notEqual((await auth.createUser({ email })).uid, uid);
    assert.equal((await otherLegacy.get()).get("userId"), other);
    const retained = (await expense.get()).data();
    assert.notEqual(retained.paidByMemberId, uid);
    assert.match(retained.paidByMemberId, /^deleted-member-[a-f0-9]{64}$/);
    assert.equal((await secondExpense.get()).get("paidByMemberId"), retained.paidByMemberId);
    assert.deepEqual(retained, {
      amountMinor: 7200, status: "posted", createdBy: "deleted-account", updatedBy: other,
      paidByMemberId: retained.paidByMemberId, updatedAt: retained.updatedAt,
    });
    for (const { updatedAt } of [retained, (await secondExpense.get()).data()]) assert.ok(updatedAt.toMillis() > before.toMillis());
    assert.deepEqual((await account.get()).data(), { name: "Efectivo", createdBy: "deleted-account", updatedAt: before });
    assert.deepEqual((await audit.get()).data(), { actorUid: other, action: "removeMember" });
    assert.equal((await db.doc(`spaces/${shared}`).get()).get("ownerId"), other);
  });

  test("reanuda a mitad de un Hogar con el mismo alias y procesa más de una página", async () => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { processAccountDeletion } = require("./accountDeletionWorker");
    const uid = randomUUID();
    const ids = Array.from({ length: 12 }, (_, i) => `!${uid}-${String(i).padStart(2, "0")}`);
    const first = db.collection(`spaces/${ids[0]}/transactions`);
    const last = db.doc(`spaces/${ids.at(-1)}/transactions/expense`);
    const lastSync = Timestamp.now();
    const data = { amountMinor: 549, createdBy: uid, updatedBy: uid, paidByMemberId: uid, updatedAt: Timestamp.fromMillis(lastSync.toMillis() - 60_000) };
    const batch = db.batch();
    for (const id of ids) {
      batch.set(db.doc(`spaces/${id}`), { type: "household", name: id, ownerId: "unrelated-owner" });
      batch.set(db.doc(`spaces/${id}/transactions/expense`), data);
    }
    for (let i = 0; i < 100; i++) batch.set(first.doc(`extra-${i}`), data);
    await batch.commit();
    const { confirmation } = await manageAccountDeletion(db, { auth: { uid }, data: { action: "preview" } });
    const request = deletionRequest(uid, confirmation);
    await manageAccountDeletion(db, request);
    const status = () => manageAccountDeletion(db, { data: { action: "status", receipt: request.data.receipt } });
    const auth = { deleteUser: async () => {} };
    const aliased = async () => (await first.where("paidByMemberId", "!=", uid).get()).docs;
    let stopped = false;
    const interrupted = new Proxy(db, {
      get(target, method) {
        if (method === "runTransaction") {
          return async (...args) => {
            if (!stopped && (await aliased()).length) {
              stopped = true;
              throw new Error("interrupción a mitad del Hogar");
            }
            return target.runTransaction(...args);
          };
        }
        const value = Reflect.get(target, method, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });

    await assert.rejects(processAccountDeletion(interrupted, auth, uid), /interrupción a mitad del Hogar/);
    assert.deepEqual(await status(), { status: "pending" });
    const done = await aliased();
    assert.equal(done.length, 100);
    const alias = done[0].get("paidByMemberId");
    assert.match(alias, /^deleted-member-[a-f0-9]{64}$/);
    assert.equal((await last.get()).get("paidByMemberId"), uid);

    await processAccountDeletion(db, auth, uid);
    assert.deepEqual(await status(), { status: "completed" });
    const clean = { amountMinor: 549, createdBy: "deleted-account", updatedBy: "deleted-account" };
    // Quien sincroniza después pide solo lo cambiado: ahí deben llegar todos los movimientos tocados.
    const rows = await first.where("updatedAt", ">=", lastSync).orderBy("updatedAt").get();
    assert.equal(rows.size, 101);
    for (const row of rows.docs) {
      const { updatedAt: _updatedAt, ...retained } = row.data();
      assert.deepEqual(retained, { ...clean, paidByMemberId: alias });
    }
    const { paidByMemberId, updatedAt, ...rest } = (await last.get()).data();
    assert.ok(updatedAt.toMillis() >= lastSync.toMillis());
    assert.deepEqual(rest, clean);
    assert.match(paidByMemberId, /^deleted-member-[a-f0-9]{64}$/);
    assert.notEqual(paidByMemberId, alias);
  });

  test("otros usuarios y espacios solo suman la revisión única de membresías al borrado", async (t) => {
    const { manageAccountDeletion } = require("./accountDeletion");
    const { processAccountDeletion } = require("./accountDeletionWorker");

    async function readsForOnePerson() {
      const [uid, host] = [randomUUID(), randomUUID()];
      const shared = `shared-${uid}`;
      await Promise.all([
        seedSpace(`personal_${uid}`, "personal", uid),
        seedSpace(shared, "household", host, [[uid, "editor"]]),
        seedInvite(shared, host, uid),
        db.doc(`spaces/${shared}/transactions/own`).set({ createdBy: uid, updatedBy: uid, paidByMemberId: uid }),
      ]);
      const preview = await countReads(t, () => manageAccountDeletion(db, { auth: { uid }, data: { action: "preview" } }));
      const request = deletionRequest(uid, preview.result.confirmation);
      const confirmation = await countReads(t, () => manageAccountDeletion(db, request));
      const memberships = (await db.collectionGroup("members").count().get()).data().count;
      const removal = await countReads(t, () => processAccountDeletion(db, { deleteUser: async () => {} }, uid));
      assert.equal((await db.doc(`accountDeletions/${uid}`).get()).get("stage"), "completed");
      return { preview: preview.reads, confirmation: confirmation.reads, removal: removal.reads - memberships };
    }

    const before = await readsForOnePerson();
    await Promise.all(Array.from({ length: 40 }, async () => {
      const [owner, guest] = [randomUUID(), randomUUID()];
      const spaceId = `shared-${owner}`;
      await Promise.all([
        seedSpace(`personal_${owner}`, "personal", owner),
        seedSpace(spaceId, "household", owner, [[guest, "editor"]]),
        seedInvite(spaceId, owner, guest),
        db.doc(`spaces/${spaceId}/transactions/theirs`).set({ createdBy: guest, updatedBy: owner, paidByMemberId: guest }),
      ]);
    }));
    t.diagnostic(`lecturas: ${JSON.stringify(before)}`);
    assert.deepEqual(await readsForOnePerson(), before);
  });
}

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "";
const functionsHost = process.env.FUNCTIONS_EMULATOR_HOST ?? "";
const callableProject = "demo-easy-expenses-privacy-http";

test("el callable autenticado inicia el trabajo y el comprobante funciona sin sesión", {
  skip: process.env.GCLOUD_PROJECT !== callableProject
    || ![authHost, functionsHost].every((host) => /^127\.0\.0\.1:\d+$/.test(host)),
}, async () => {
  const email = `${randomUUID()}@example.test`;
  const signup = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "Synthet1c!", returnSecureToken: true }),
  });
  assert.equal(signup.status, 200);
  const { idToken } = await signup.json();
  const call = (data, token) => fetch(`http://${functionsHost}/${callableProject}/us-central1/manageAccountDeletion`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data }),
  });
  assert.equal((await call({ action: "preview" }, idToken)).status, 200);
  assert.equal((await call({ action: "preview" })).status, 401);
  const { result: { confirmation, receipt } } = await (await call({ action: "preview" }, idToken)).json();
  assert.match(receipt, /^[a-f0-9]{64}$/);
  const accepted = await call({ action: "request", confirmation, receipt }, idToken);
  assert.equal(accepted.status, 200, await accepted.clone().text());
  assert.deepEqual((await accepted.json()).result, { status: "pending" });

  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    const response = await call({ action: "status", receipt });
    assert.equal(response.status, 200);
    if ((await response.json()).result.status === "completed") return;
    await delay(500);
  }
  assert.fail("El disparador no completó la eliminación sintética.");
});
