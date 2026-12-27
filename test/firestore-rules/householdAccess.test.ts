import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, doc, getDocFromServer, getDocsFromServer, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";

let env: RulesTestEnvironment;
const projectId = "easy-expenses-rules-test";
const spaceId = "household-access-rules";

beforeAll(async () => {
  const endpoint = /^(127\.0\.0\.1|localhost):(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? "");
  if (!endpoint) throw new Error("Esta suite necesita un emulador de Firestore local.");
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: endpoint[1],
      port: Number(endpoint[2]),
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
    },
  });
});

it("un cambio de rol corta escrituras y un retiro corta lecturas con el mismo cliente", async () => {
  const id = "household-role-rules";
  const guest = "guest";
  const memberPath = `spaces/${id}/members/${guest}`;
  const indexPath = `users/${guest}/spaceRefs/${id}`;
  const change = (role?: string) => env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    for (const path of [memberPath, indexPath]) {
      if (role) batch.set(doc(db, path), { role });
      else batch.delete(doc(db, path));
    }
    await batch.commit();
  });
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "spaces", id), { ownerId: "owner", type: "household" });
  });
  await change("editor");
  const db = env.authenticatedContext(guest).firestore();
  const account = doc(db, "spaces", id, "accounts", "synthetic");
  const now = new Date("2026-12-02T00:00:00Z");
  const data = {
    name: "Cuenta sintética", type: "wallet", currency: "COP", openingBalanceMinor: 0,
    includeInTotal: true, sortOrder: 0, createdBy: guest, createdAt: now, updatedAt: now, schemaVersion: 2,
  };
  await assertSucceeds(setDoc(account, data));
  await change("viewer");
  await assertSucceeds(getDocFromServer(account));
  await assertFails(setDoc(doc(account.parent, "would-write"), data));
  await change();
  await assertFails(getDocFromServer(account));
  await assertFails(getDocFromServer(doc(db, "spaces", id)));
  expect((await assertSucceeds(getDocFromServer(doc(db, indexPath)))).exists()).toBe(false);
});

afterAll(async () => env?.cleanup());

it("un editor de Hogar puede registrar un gasto común, pero no saltarse el flujo de cuotas", async () => {
  const now = new Date("2026-12-04T12:00:00Z");
  const path = `spaces/${spaceId}`;
  const expense = {
    type: "expense", status: "posted", amountMinor: 2000, currency: "COP", occurredAt: now,
    accountId: "unassigned", categoryId: "internet", createdBy: "editor", updatedBy: "editor",
    createdAt: now, updatedAt: serverTimestamp(), schemaVersion: 2,
  };
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, path), { type: "household" });
    await setDoc(doc(db, `${path}/members/editor`), { role: "editor" });
    await setDoc(doc(db, `${path}/transactions/linked`), { ...expense, billOccurrenceId: "quota" });
  });
  const db = env.authenticatedContext("editor").firestore();
  await assertSucceeds(setDoc(doc(db, `${path}/transactions/ordinary`), expense));
  await assertFails(setDoc(doc(db, `${path}/transactions/forged`), { ...expense, billOccurrenceId: "quota" }));
  await assertFails(updateDoc(doc(db, `${path}/transactions/linked`), { status: "void", updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(db, `${path}/bills/internet`), {
    name: "Internet", defaultAmountMinor: 2000, currency: "COP", categoryId: "internet",
    recurrence: null, reminderOffsetsDays: [], timezone: "America/Bogota", active: true,
    createdBy: "editor", createdAt: now, updatedAt: now, schemaVersion: 2,
  }));
  await assertFails(setDoc(doc(db, `${path}/billOccurrences/quota`), {
    billId: "internet", dueAt: now, amountMinor: 2000, status: "scheduled",
    createdAt: now, updatedAt: now, schemaVersion: 2,
  }));
  for (const privatePath of ["bills/internet/cycles/2026-12-04", "billRequests/request"]) {
    const ref = doc(db, `${path}/${privatePath}`);
    await assertFails(setDoc(ref, { occurrenceId: "quota" }));
    await assertFails(getDocFromServer(ref));
  }
});

it("Firestore no permite leer, listar ni escribir invitaciones y auditoría desde la app", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "spaces", spaceId, "members", "owner"), { role: "owner" });
    await setDoc(doc(db, "spaceInvites", "synthetic-id"), { spaceId, role: "viewer" });
    await setDoc(doc(db, "spaces", spaceId, "membershipAudit", "synthetic-audit"), { action: "createInvite" });
  });
  const db = env.authenticatedContext("owner").firestore();
  for (const path of ["spaceInvites/synthetic-id", `spaces/${spaceId}/membershipAudit/synthetic-audit`]) {
    const ref = doc(db, path);
    await assertFails(getDocFromServer(ref));
    await assertFails(getDocsFromServer(ref.parent));
    await assertFails(setDoc(ref, { role: "owner" }));
    await assertFails(setDoc(doc(collection(db, ref.parent.path)), { role: "owner" }));
  }
});

it("una solicitud de eliminación bloquea el bootstrap de Personal y escrituras de clientes legados", async () => {
  const uid = "deletion-rules-user";
  const db = env.authenticatedContext(uid).firestore();
  const now = new Date("2026-12-05T00:00:00Z");
  const payment = {
    name: "Pago sintético", amount: 1, expirationDate: now, paymentSources: [],
    categories: [], alertDaysBefore: null, isPaid: false, paidDate: null,
    userId: uid, createdAt: now, updatedAt: now,
  };
  const space = {
    name: "Personal", type: "personal", ownerId: uid, baseCurrency: "COP",
    timezone: "America/Bogota", createdAt: now, updatedAt: now, schemaVersion: 2,
  };
  await assertSucceeds(setDoc(doc(db, "spaces", "synthetic-before"), space));
  const category = {
    name: "Categoría sintética", type: "Gasto", icon: "cart", color: "#305050",
    userId: uid, createdAt: now, updatedAt: now,
  };
  const legacyCategory = doc(db, "categories", "privacy-before");
  await assertSucceeds(setDoc(legacyCategory, category));
  await assertSucceeds(setDoc(doc(db, "payments", "privacy-before"), payment));

  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "accountDeletions", uid), { receiptHash: "synthetic" });
  });

  await assertFails(setDoc(doc(db, "spaces", `personal_${uid}`), space));
  await assertFails(setDoc(doc(db, "spaces", "synthetic-legacy-id"), space));
  await assertFails(setDoc(doc(db, "categories", "privacy-after"), category));
  await assertFails(updateDoc(legacyCategory, { name: "Otro nombre", updatedAt: now }));
  await assertFails(setDoc(doc(db, "payments", "privacy-after"), payment));
});

it("un Hogar conserva atribuciones históricas y bloquea volver a asignar un pagador que salió", async () => {
  const path = "spaces/household-deletion-history-rules";
  const editor = "deletion-editor";
  const former = "deletion-former-member";
  const now = new Date("2026-12-05T00:00:00Z");
  const expense = {
    type: "expense", status: "posted", amountMinor: 2000, currency: "COP", occurredAt: now,
    accountId: "unassigned", categoryId: "internet", createdBy: editor, updatedBy: editor,
    createdAt: now, updatedAt: serverTimestamp(), schemaVersion: 2,
  };
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, path), { type: "household", ownerId: editor });
    await setDoc(doc(db, `${path}/members/${editor}`), { role: "owner" });
    await setDoc(doc(db, `${path}/transactions/old`), { ...expense, paidByMemberId: former });
  });
  const db = env.authenticatedContext(editor).firestore();
  await assertSucceeds(updateDoc(doc(db, `${path}/transactions/old`), { note: "Histórico", updatedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(db, `${path}/transactions/current`), { ...expense, paidByMemberId: editor }));
  await assertFails(updateDoc(doc(db, `${path}/transactions/current`), { paidByMemberId: former, updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(db, `${path}/transactions/new`), { ...expense, paidByMemberId: former }));
});
