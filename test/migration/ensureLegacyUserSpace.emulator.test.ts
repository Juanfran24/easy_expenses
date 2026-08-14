// S-05.8b: prueba de integración de ensureLegacyUserSpace contra el
// Firestore + Auth Emulator Suite real (Admin SDK, no mocks) — mismo camino
// que scripts/migration/applyCategoryMigration.ts/applyTransactionMigration.ts
// usan antes de migrar un usuario legado sin espacio personal. Corre con
// `npm run test:migration` (scripts/test-migration.js ahora levanta también
// el emulador de auth).
//
// Descubierto en vivo contra producción (S-05.8b): `spaces` está vacía para
// los 14 usuarios reales porque la app instalada es pre-PR-04 — este es el
// bootstrap que lo resuelve antes de escribir categorías/transacciones.
import { deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { UNASSIGNED_ACCOUNT_ID } from "../../src/models/Account";
import { getAdminApp } from "../../scripts/migration/adminApp";
import { ensureLegacyUserSpace } from "../../scripts/migration/ensureLegacyUserSpace";

const PROJECT_ID = "easy-expenses-migration-test-space-bootstrap";
process.env.GCLOUD_PROJECT = PROJECT_ID;
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";

afterAll(async () => {
  await deleteApp(getAdminApp());
});

const clearFirestore = async (): Promise<void> => {
  const response = await fetch(
    `http://${emulatorHost}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    throw new Error(`No se pudo limpiar el emulador: ${response.status}`);
  }
};

afterEach(async () => {
  await clearFirestore();
});

describe("ensureLegacyUserSpace contra el emulador real", () => {
  it("crea espacio personal + membresía owner + spaceRef + cuenta Sin asignar para un usuario legado sin espacio", async () => {
    const auth = getAuth(getAdminApp());
    await auth.createUser({ uid: "legacy-uid-1", email: "legacy1@example.com", displayName: "Legacy Uno" });

    const spaceId = await ensureLegacyUserSpace("legacy-uid-1");

    const db = getFirestore(getAdminApp());
    const spaceDoc = await db.collection("spaces").doc(spaceId).get();
    expect(spaceDoc.exists).toBe(true);
    expect(spaceDoc.data()).toMatchObject({
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId: "legacy-uid-1",
      schemaVersion: 2,
    });

    const memberDoc = await db.collection("spaces").doc(spaceId).collection("members").doc("legacy-uid-1").get();
    expect(memberDoc.data()).toMatchObject({ role: "owner", displayNameSnapshot: "Legacy Uno" });

    const spaceRefDoc = await db.collection("users").doc("legacy-uid-1").collection("spaceRefs").doc(spaceId).get();
    expect(spaceRefDoc.data()).toEqual({ role: "owner" });

    const accountDoc = await db
      .collection("spaces")
      .doc(spaceId)
      .collection("accounts")
      .doc(UNASSIGNED_ACCOUNT_ID)
      .get();
    expect(accountDoc.data()).toMatchObject({ name: "Sin asignar", openingBalanceMinor: 0, currency: "COP" });
  });

  it("usa el email como displayName cuando el usuario de Auth no tiene displayName", async () => {
    const auth = getAuth(getAdminApp());
    await auth.createUser({ uid: "legacy-uid-2", email: "sinnombre@example.com" });

    const spaceId = await ensureLegacyUserSpace("legacy-uid-2");

    const memberDoc = await getFirestore(getAdminApp())
      .collection("spaces")
      .doc(spaceId)
      .collection("members")
      .doc("legacy-uid-2")
      .get();
    expect(memberDoc.data()?.displayNameSnapshot).toBe("sinnombre@example.com");
  });

  it("es idempotente: si el uid ya tiene un spaceRef, no crea nada nuevo y devuelve el espacio existente", async () => {
    const auth = getAuth(getAdminApp());
    await auth.createUser({ uid: "legacy-uid-3", email: "legacy3@example.com" });

    const firstSpaceId = await ensureLegacyUserSpace("legacy-uid-3");
    const secondSpaceId = await ensureLegacyUserSpace("legacy-uid-3");

    expect(secondSpaceId).toBe(firstSpaceId);
    const spacesSnapshot = await getFirestore(getAdminApp())
      .collection("spaces")
      .where("ownerId", "==", "legacy-uid-3")
      .get();
    expect(spacesSnapshot.docs).toHaveLength(1);
  });
});
