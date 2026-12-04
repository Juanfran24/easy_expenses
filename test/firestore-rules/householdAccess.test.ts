import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, doc, getDocFromServer, getDocsFromServer, setDoc, writeBatch } from "firebase/firestore";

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
