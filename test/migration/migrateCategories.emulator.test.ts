// S-05.2: prueba de integración de la migración de categorías contra el
// Firestore Emulator Suite real (Admin SDK, no mocks) — mismo camino que
// scripts/migration/migrateCategories.ts usa contra staging/producción.
// Corre con `npm run test:migration`.
//
// Cubre el criterio de cierre de la sesión: conteo de categorías resueltas
// y huérfanas reportado, ningún documento queda apuntando a un id
// sintético (las categorías v2 creadas tienen ids reales), los que
// necesitan revisión están listados, y la migración es idempotente
// (repetir no duplica, plan §12.1).
import { deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { legacyFixtureDataset, ALICE_UID, BOB_UID } from "../../src/features/migration/fixtures/legacyFixtures";
import { buildMigrationRunRecord } from "../../src/features/migration/migrationRun";
import { getAdminApp } from "../../scripts/migration/adminApp";
import { runCategoryMigration } from "../../scripts/migration/applyCategoryMigration";
import { writeMigrationRun } from "../../scripts/migration/writeMigrationRun";

// Proyecto propio, distinto del que usa dryRun.emulator.test.ts: ambos
// archivos corren como procesos de Jest separados contra el MISMO
// emulador, así que si compartieran project id sus lecturas/escrituras se
// pisarían entre sí. Se fija ANTES de la primera llamada a `getAdminApp()`
// (que cachea la app la primera vez que se invoca) para que la migración
// bajo prueba (`runCategoryMigration`, que usa `getAdminApp()`
// internamente) y este archivo lean/escriban exactamente el mismo proyecto
// — usar una app Admin propia y distinta aquí fue el bug original: dos
// instancias de app distintas, aunque apunten "al mismo project id", no
// están garantizadas a compartir caché/config si una de las dos no pasó
// por la misma inicialización.
const PROJECT_ID = "easy-expenses-migration-test-categories";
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

const ALICE_SPACE_ID = "space-alice";
const BOB_SPACE_ID = "space-bob";

const seedPersonalSpace = async (spaceId: string, ownerId: string): Promise<void> => {
  const now = new Date();
  await getFirestore(getAdminApp())
    .collection("spaces")
    .doc(spaceId)
    .set({
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
};

const seedLegacyFixtures = async (): Promise<void> => {
  const db = getFirestore(getAdminApp());
  const batch = db.batch();
  for (const doc of legacyFixtureDataset.transactions) {
    batch.set(db.collection("transactions").doc(doc.id), doc.data);
  }
  for (const doc of legacyFixtureDataset.payments) {
    batch.set(db.collection("payments").doc(doc.id), doc.data);
  }
  for (const doc of legacyFixtureDataset.categories) {
    batch.set(db.collection("categories").doc(doc.id), doc.data);
  }
  await batch.commit();
};

describe("migración de categorías contra el emulador real", () => {
  it("en preview (apply:false) calcula el plan completo y no escribe nada", async () => {
    await seedLegacyFixtures();
    await seedPersonalSpace(ALICE_SPACE_ID, ALICE_UID);
    await seedPersonalSpace(BOB_SPACE_ID, BOB_UID);

    const result = await runCategoryMigration({ apply: false });

    expect(result.plan.candidates).toHaveLength(5);
    expect(result.plan.issues).toHaveLength(3);
    expect(result.created).toHaveLength(5);
    expect(result.skippedAlreadyMigrated).toHaveLength(0);
    expect(result.missingSpace).toHaveLength(0);
    expect(result.writesPerformed).toBe(0);

    const aliceCategories = await getFirestore(getAdminApp())
      .collection("spaces")
      .doc(ALICE_SPACE_ID)
      .collection("categories")
      .get();
    expect(aliceCategories.empty).toBe(true);
  });

  it("aplica de verdad, es idempotente en una segunda corrida, y deja legacyId real en cada categoría (nunca un id sintético)", async () => {
    await seedLegacyFixtures();
    await seedPersonalSpace(ALICE_SPACE_ID, ALICE_UID);
    await seedPersonalSpace(BOB_SPACE_ID, BOB_UID);

    const firstRun = await runCategoryMigration({ apply: true });
    expect(firstRun.writesPerformed).toBe(5);
    expect(firstRun.created).toHaveLength(5);
    expect(firstRun.skippedAlreadyMigrated).toHaveLength(0);

    const runRecord = buildMigrationRunRecord({
      id: "apply-test-run",
      mode: "apply",
      targetProjectId: PROJECT_ID,
      startedAt: new Date(),
      finishedAt: new Date(),
      writesPerformed: firstRun.writesPerformed,
      summary: { candidatos: firstRun.plan.candidates.length, creadas: firstRun.created.length },
    });
    await writeMigrationRun(runRecord);

    const db = getFirestore(getAdminApp());
    const aliceCategories = await db.collection("spaces").doc(ALICE_SPACE_ID).collection("categories").get();
    const bobCategories = await db.collection("spaces").doc(BOB_SPACE_ID).collection("categories").get();
    expect(aliceCategories.docs).toHaveLength(4); // salario, comida, comida-dup, entretenimiento
    expect(bobCategories.docs).toHaveLength(1); // otros

    for (const doc of [...aliceCategories.docs, ...bobCategories.docs]) {
      const data = doc.data();
      expect(typeof data.legacyId).toBe("string");
      expect((data.legacyId as string).length).toBeGreaterThan(0);
      expect(data.schemaVersion).toBe(2);
      expect(["income", "expense"]).toContain(data.type);
      expect(data.migratedAt).toBeDefined();
    }

    const persistedRun = await db.collection("migrationRuns").doc("apply-test-run").get();
    expect(persistedRun.exists).toBe(true);
    expect(persistedRun.data()?.mode).toBe("apply");
    expect(persistedRun.data()?.writesPerformed).toBe(5);

    // Segunda corrida: repetir no duplica (plan §12.1).
    const secondRun = await runCategoryMigration({ apply: true });
    expect(secondRun.writesPerformed).toBe(0);
    expect(secondRun.created).toHaveLength(0);
    expect(secondRun.skippedAlreadyMigrated).toHaveLength(5);

    const aliceCategoriesAfter = await db.collection("spaces").doc(ALICE_SPACE_ID).collection("categories").get();
    const bobCategoriesAfter = await db.collection("spaces").doc(BOB_SPACE_ID).collection("categories").get();
    expect(aliceCategoriesAfter.docs).toHaveLength(4);
    expect(bobCategoriesAfter.docs).toHaveLength(1);
  });

  it("nunca edita transactions/payments existentes (alcance aditivo)", async () => {
    await seedLegacyFixtures();
    await seedPersonalSpace(ALICE_SPACE_ID, ALICE_UID);
    await seedPersonalSpace(BOB_SPACE_ID, BOB_UID);

    const db = getFirestore(getAdminApp());
    const beforeTx = await db.collection("transactions").doc("tx-2").get();
    const beforePay = await db.collection("payments").doc("pay-2").get();

    await runCategoryMigration({ apply: true });

    const afterTx = await db.collection("transactions").doc("tx-2").get();
    const afterPay = await db.collection("payments").doc("pay-2").get();
    expect(afterTx.data()).toEqual(beforeTx.data());
    expect(afterPay.data()).toEqual(beforePay.data());
  });

  it("reporta sinEspacio cuando un usuario con datos legado no tiene espacio personal, sin lanzar ni escribir", async () => {
    const db = getFirestore(getAdminApp());
    await db.collection("categories").doc("cat-no-space").set({
      name: "Sin espacio",
      type: "Gasto",
      icon: "help",
      color: "#000000",
      userId: "user-sin-espacio",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    // Deliberadamente sin sembrar ningún `spaces` para "user-sin-espacio".

    const result = await runCategoryMigration({ apply: true });

    expect(result.missingSpace).toHaveLength(1);
    expect(result.missingSpace[0].ownerUserId).toBe("user-sin-espacio");
    expect(result.writesPerformed).toBe(0);
  });

  it("con uid, acota la migración a un solo usuario interno sin arrastrar al resto (S-05.8a, plan §12.3 paso 5)", async () => {
    await seedLegacyFixtures();
    await seedPersonalSpace(ALICE_SPACE_ID, ALICE_UID);
    await seedPersonalSpace(BOB_SPACE_ID, BOB_UID);

    const result = await runCategoryMigration({ apply: true, uid: ALICE_UID });

    expect(result.created.every((c) => c.ownerUserId === ALICE_UID)).toBe(true);
    expect(result.writesPerformed).toBe(4); // salario, comida, comida-dup, entretenimiento

    const db = getFirestore(getAdminApp());
    const aliceCategories = await db.collection("spaces").doc(ALICE_SPACE_ID).collection("categories").get();
    const bobCategories = await db.collection("spaces").doc(BOB_SPACE_ID).collection("categories").get();
    expect(aliceCategories.docs).toHaveLength(4);
    expect(bobCategories.empty).toBe(true);
  });

  it("con uid + apply, crea el espacio personal solo (bootstrap S-05.8b) cuando el usuario legado todavía no tiene uno", async () => {
    await seedLegacyFixtures();
    // Deliberadamente SIN seedPersonalSpace: reproduce el caso real
    // encontrado contra producción (usuario con datos legado, sin
    // `spaces/{spaceId}` porque nunca abrió la app v2).
    await getAuth(getAdminApp()).createUser({ uid: ALICE_UID, email: "alice@example.com", displayName: "Alice" });

    const result = await runCategoryMigration({ apply: true, uid: ALICE_UID });

    expect(result.missingSpace).toHaveLength(0);
    expect(result.writesPerformed).toBe(4);

    const spacesSnapshot = await getFirestore(getAdminApp())
      .collection("spaces")
      .where("ownerId", "==", ALICE_UID)
      .get();
    expect(spacesSnapshot.docs).toHaveLength(1);
    const bootstrappedSpaceId = spacesSnapshot.docs[0].id;
    const categories = await getFirestore(getAdminApp())
      .collection("spaces")
      .doc(bootstrappedSpaceId)
      .collection("categories")
      .get();
    expect(categories.docs).toHaveLength(4);
  });
});
