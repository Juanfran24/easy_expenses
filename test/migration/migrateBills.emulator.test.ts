// S-06.2 (ADR-0011): prueba de integración de la migración de Payments
// contra el Firestore Emulator Suite real (Admin SDK, no mocks) — mismo
// camino que scripts/migration/migrateBills.ts usa contra staging/producción.
// Corre con `npm run test:migration`.
//
// Cubre el criterio de cierre de la ficha (plan §12.3, reconciliación de
// diferencias cero): conteo y monto de pagos totales/pagados/pendientes
// antes/después, cero duplicados por `legacyId`, y que cada `Bill` nace con
// `defaultAccountId: null` (plan §12.2). Depende de que S-05.2 (migración
// de categorías) ya haya corrido contra el mismo proyecto — cada test corre
// `runCategoryMigration({ apply: true })` primero, igual que ocurriría en
// staging/producción.
import { deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import {
  ALICE_UID,
  BOB_UID,
  legacyFixtureDataset,
} from "../../src/features/migration/fixtures/legacyFixtures";
import { buildMigrationRunRecord } from "../../src/features/migration/migrationRun";
import { getAdminApp } from "../../scripts/migration/adminApp";
import { runBillMigration } from "../../scripts/migration/applyBillMigration";
import { runCategoryMigration } from "../../scripts/migration/applyCategoryMigration";
import { writeMigrationRun } from "../../scripts/migration/writeMigrationRun";

// Project id propio, distinto de dryRun/migrateCategories/migrateTransactions:
// los archivos corren como procesos de Jest separados contra el MISMO
// emulador (mismo patrón y motivo documentado en migrateCategories.emulator.test.ts).
const PROJECT_ID = "easy-expenses-migration-test-bills";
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

// Prepara el terreno exactamente como estaría en staging al llegar a
// S-06.2: espacios personales ya existentes (PR-04) y categorías v2 ya
// migradas de verdad (S-05.2, no un mock).
const seedSpacesAndMigratedCategories = async (): Promise<void> => {
  await seedPersonalSpace(ALICE_SPACE_ID, ALICE_UID);
  await seedPersonalSpace(BOB_SPACE_ID, BOB_UID);
  await runCategoryMigration({ apply: true });
};

const fetchBills = async (spaceId: string) => {
  const snapshot = await getFirestore(getAdminApp())
    .collection("spaces")
    .doc(spaceId)
    .collection("bills")
    .get();
  return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
};

const fetchBillOccurrences = async (spaceId: string) => {
  const snapshot = await getFirestore(getAdminApp())
    .collection("spaces")
    .doc(spaceId)
    .collection("billOccurrences")
    .get();
  return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
};

describe("migración de Payments contra el emulador real", () => {
  it("en preview (apply:false) calcula el plan completo y no escribe nada", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const result = await runBillMigration({ apply: false });

    expect(result.plan.candidates).toHaveLength(2); // pay-1, pay-6
    expect(result.plan.issues).toHaveLength(4); // pay-2, pay-3, pay-4, pay-5
    expect(result.created).toHaveLength(2);
    expect(result.skippedAlreadyMigrated).toHaveLength(0);
    expect(result.writesPerformed).toBe(0);

    expect(await fetchBills(ALICE_SPACE_ID)).toHaveLength(0);
    expect(await fetchBills(BOB_SPACE_ID)).toHaveLength(0);
  });

  it("aplica de verdad, es idempotente en una segunda corrida, y cada Bill nace con defaultAccountId=null, active=true y legacyId real", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const firstRun = await runBillMigration({ apply: true });
    expect(firstRun.writesPerformed).toBe(4); // 2 candidatos x (Bill + BillOccurrence)
    expect(firstRun.created).toHaveLength(2);

    const runRecord = buildMigrationRunRecord({
      id: "bills-apply-test-run",
      mode: "apply",
      targetProjectId: PROJECT_ID,
      startedAt: new Date(),
      finishedAt: new Date(),
      writesPerformed: firstRun.writesPerformed,
      summary: { candidatos: firstRun.plan.candidates.length, creadas: firstRun.created.length },
    });
    await writeMigrationRun(runRecord);

    const aliceBills = await fetchBills(ALICE_SPACE_ID);
    const bobBills = await fetchBills(BOB_SPACE_ID);
    expect(aliceBills).toHaveLength(2); // pay-1, pay-6
    expect(bobBills).toHaveLength(0);

    for (const { data } of aliceBills) {
      expect(data.defaultAccountId).toBeNull();
      expect(data.recurrence).toBeNull();
      expect(data.active).toBe(true);
      expect(data.schemaVersion).toBe(2);
      expect(typeof data.legacyId).toBe("string");
      expect((data.legacyId as string).length).toBeGreaterThan(0);
      expect(data.migratedAt).toBeDefined();
      expect(typeof data.categoryId).toBe("string");
      expect((data.categoryId as string).startsWith("default-")).toBe(false);
    }

    const aliceOccurrences = await fetchBillOccurrences(ALICE_SPACE_ID);
    expect(aliceOccurrences).toHaveLength(2);
    for (const { data } of aliceOccurrences) {
      expect(["scheduled", "paid"]).toContain(data.status);
      expect(typeof data.billId).toBe("string");
      expect(typeof data.legacyId).toBe("string");
      expect(data.migratedAt).toBeDefined();
      expect(aliceBills.some((bill) => bill.id === data.billId)).toBe(true);
    }

    const persistedRun = await getFirestore(getAdminApp())
      .collection("migrationRuns")
      .doc("bills-apply-test-run")
      .get();
    expect(persistedRun.exists).toBe(true);
    expect(persistedRun.data()?.writesPerformed).toBe(4);

    // Segunda corrida: repetir no duplica (plan §12.1) — cero duplicados por legacyId.
    const secondRun = await runBillMigration({ apply: true });
    expect(secondRun.writesPerformed).toBe(0);
    expect(secondRun.created).toHaveLength(0);
    expect(secondRun.skippedAlreadyMigrated).toHaveLength(2);

    const aliceBillsAfter = await fetchBills(ALICE_SPACE_ID);
    expect(aliceBillsAfter).toHaveLength(2);
    const allLegacyIds = aliceBillsAfter.map((doc) => doc.data.legacyId);
    expect(new Set(allLegacyIds).size).toBe(allLegacyIds.length);
  });

  it("reconciliación §12.3: conteo y monto de pagos totales/pagados/pendientes son idénticos antes y después", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();
    await runBillMigration({ apply: true });

    const aliceOccurrences = await fetchBillOccurrences(ALICE_SPACE_ID);

    // Solo los pagos que SÍ debían migrar (plan §12.3): pay-1 (32900,
    // pendiente) y pay-6 (180000, pagado). pay-2/3/4/5 quedan fuera a
    // propósito (needsReview/unresolvedCategory/orphan), no se cuentan.
    const expectedTotalCount = 2;
    const expectedTotalAmount = 32900 + 180000;
    const expectedPaidCount = 1;
    const expectedPaidAmount = 180000;
    const expectedPendingCount = 1;
    const expectedPendingAmount = 32900;

    const totalCount = aliceOccurrences.length;
    const totalAmount = aliceOccurrences.reduce(
      (sum, { data }) => sum + (data.amountMinor as number),
      0
    );
    const paid = aliceOccurrences.filter(({ data }) => data.status === "paid");
    const pending = aliceOccurrences.filter(({ data }) => data.status === "scheduled");

    expect(totalCount).toBe(expectedTotalCount);
    expect(totalAmount).toBe(expectedTotalAmount);
    expect(paid).toHaveLength(expectedPaidCount);
    expect(paid.reduce((sum, { data }) => sum + (data.amountMinor as number), 0)).toBe(
      expectedPaidAmount
    );
    expect(pending).toHaveLength(expectedPendingCount);
    expect(pending.reduce((sum, { data }) => sum + (data.amountMinor as number), 0)).toBe(
      expectedPendingAmount
    );
  });

  it("nunca edita payments/transactions/categories legado existentes (alcance aditivo)", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const db = getFirestore(getAdminApp());
    const before = await db.collection("payments").doc("pay-1").get();

    await runBillMigration({ apply: true });

    const after = await db.collection("payments").doc("pay-1").get();
    expect(after.data()).toEqual(before.data());
  });

  it("reporta missingSpace cuando un usuario con pagos legado no tiene espacio personal, sin lanzar ni escribir", async () => {
    const db = getFirestore(getAdminApp());
    await db.collection("payments").doc("pay-no-space").set({
      name: "Sin espacio",
      amount: 1000,
      expirationDate: new Date(),
      categories: ["cat-x"],
      userId: "user-sin-espacio",
      isPaid: false,
    });
    // Deliberadamente sin sembrar ningún `spaces` para "user-sin-espacio".

    const result = await runBillMigration({ apply: true });

    expect(result.plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "pay-no-space", kind: "missingSpace" })
    );
    expect(result.writesPerformed).toBe(0);
  });

  it("con uid + apply, migra categorías y obligaciones de un usuario legado que nunca tuvo espacio (bootstrap de punta a punta)", async () => {
    await seedLegacyFixtures();
    // Deliberadamente SIN seedSpacesAndMigratedCategories: reproduce la
    // secuencia real contra producción — ni espacio ni categorías v2
    // existen todavía para este usuario.
    await getAuth(getAdminApp()).createUser({ uid: ALICE_UID, email: "alice@example.com", displayName: "Alice" });

    const categoryRun = await runCategoryMigration({ apply: true, uid: ALICE_UID });
    expect(categoryRun.missingSpace).toHaveLength(0);

    const billRun = await runBillMigration({ apply: true, uid: ALICE_UID });
    expect(billRun.writesPerformed).toBe(4); // pay-1, pay-6

    const spacesSnapshot = await getFirestore(getAdminApp())
      .collection("spaces")
      .where("ownerId", "==", ALICE_UID)
      .get();
    expect(spacesSnapshot.docs).toHaveLength(1);
    const aliceBills = await fetchBills(spacesSnapshot.docs[0].id);
    expect(aliceBills).toHaveLength(2);
  });

  it("con uid, acota la migración a un solo usuario interno sin arrastrar al resto (plan §12.3 paso 5)", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const result = await runBillMigration({ apply: true, uid: ALICE_UID });

    expect(result.created.every((c) => c.ownerUserId === ALICE_UID)).toBe(true);
    expect(result.writesPerformed).toBe(4); // pay-1, pay-6

    const aliceBills = await fetchBills(ALICE_SPACE_ID);
    const bobBills = await fetchBills(BOB_SPACE_ID);
    expect(aliceBills).toHaveLength(2);
    expect(bobBills).toHaveLength(0);
  });
});
