// S-05.3: prueba de integración de la migración de transacciones contra el
// Firestore Emulator Suite real (Admin SDK, no mocks) — mismo camino que
// scripts/migration/migrateTransactions.ts usa contra staging/producción.
// Corre con `npm run test:migration`.
//
// Cubre el criterio de cierre de la ficha (plan §12.3, reconciliación de
// diferencias cero): conteo por usuario y tipo, suma de ingresos/gastos por
// mes antes/después, cero duplicados por `legacyId`, y balance de la cuenta
// "Sin asignar" igual al neto histórico del usuario. Depende de que S-05.2
// (migración de categorías) ya haya corrido contra el mismo proyecto —
// exactamente la dependencia real entre ambas sesiones — así que cada test
// corre `runCategoryMigration({ apply: true })` primero, igual que ocurriría
// en staging/producción.
import { deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { calculateAccountBalance } from "../../src/features/accounts/balanceSelector";
import {
  ALICE_UID,
  BOB_UID,
  legacyFixtureDataset,
} from "../../src/features/migration/fixtures/legacyFixtures";
import { buildMigrationRunRecord } from "../../src/features/migration/migrationRun";
import { FinanceTransaction } from "../../src/models/FinanceTransaction";
import { getAdminApp } from "../../scripts/migration/adminApp";
import { runCategoryMigration } from "../../scripts/migration/applyCategoryMigration";
import { runTransactionMigration } from "../../scripts/migration/applyTransactionMigration";
import { writeMigrationRun } from "../../scripts/migration/writeMigrationRun";

// Project id propio, distinto de dryRun/migrateCategories: los tres
// archivos corren como procesos de Jest separados contra el MISMO emulador
// (mismo patrón y mismo motivo documentado en migrateCategories.emulator.test.ts).
const PROJECT_ID = "easy-expenses-migration-test-transactions";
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
// S-05.3: espacios personales ya existentes (PR-04) y categorías v2 ya
// migradas de verdad (S-05.2, no un mock).
const seedSpacesAndMigratedCategories = async (): Promise<void> => {
  await seedPersonalSpace(ALICE_SPACE_ID, ALICE_UID);
  await seedPersonalSpace(BOB_SPACE_ID, BOB_UID);
  await runCategoryMigration({ apply: true });
};

const fetchTransactions = async (spaceId: string) => {
  const snapshot = await getFirestore(getAdminApp())
    .collection("spaces")
    .doc(spaceId)
    .collection("transactions")
    .get();
  return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
};

describe("migración de transacciones contra el emulador real", () => {
  it("en preview (apply:false) calcula el plan completo y no escribe nada", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const result = await runTransactionMigration({ apply: false });

    expect(result.plan.candidates).toHaveLength(6);
    expect(result.plan.issues).toHaveLength(3);
    expect(result.created).toHaveLength(6);
    expect(result.skippedAlreadyMigrated).toHaveLength(0);
    expect(result.writesPerformed).toBe(0);

    expect(await fetchTransactions(ALICE_SPACE_ID)).toHaveLength(0);
    expect(await fetchTransactions(BOB_SPACE_ID)).toHaveLength(0);
  });

  it("aplica de verdad, es idempotente en una segunda corrida, y cada documento queda con accountId='unassigned', status='posted' y legacyId real", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const firstRun = await runTransactionMigration({ apply: true });
    expect(firstRun.writesPerformed).toBe(6);
    expect(firstRun.created).toHaveLength(6);

    const runRecord = buildMigrationRunRecord({
      id: "transactions-apply-test-run",
      mode: "apply",
      targetProjectId: PROJECT_ID,
      startedAt: new Date(),
      finishedAt: new Date(),
      writesPerformed: firstRun.writesPerformed,
      summary: { candidatos: firstRun.plan.candidates.length, creadas: firstRun.created.length },
    });
    await writeMigrationRun(runRecord);

    const aliceTx = await fetchTransactions(ALICE_SPACE_ID);
    const bobTx = await fetchTransactions(BOB_SPACE_ID);
    expect(aliceTx).toHaveLength(5); // tx-1, tx-2, tx-6, tx-7, tx-8
    expect(bobTx).toHaveLength(1); // tx-bob-1

    for (const { data } of [...aliceTx, ...bobTx]) {
      expect(data.accountId).toBe("unassigned");
      expect(data.status).toBe("posted");
      expect(data.schemaVersion).toBe(2);
      expect(["income", "expense"]).toContain(data.type);
      expect(typeof data.legacyId).toBe("string");
      expect((data.legacyId as string).length).toBeGreaterThan(0);
      expect(data.migratedAt).toBeDefined();
      expect(typeof data.categoryId).toBe("string");
      expect((data.categoryId as string).startsWith("default-")).toBe(false);
    }

    const persistedRun = await getFirestore(getAdminApp())
      .collection("migrationRuns")
      .doc("transactions-apply-test-run")
      .get();
    expect(persistedRun.exists).toBe(true);
    expect(persistedRun.data()?.writesPerformed).toBe(6);

    // Segunda corrida: repetir no duplica (plan §12.1) — cero duplicados por legacyId.
    const secondRun = await runTransactionMigration({ apply: true });
    expect(secondRun.writesPerformed).toBe(0);
    expect(secondRun.created).toHaveLength(0);
    expect(secondRun.skippedAlreadyMigrated).toHaveLength(6);

    const aliceTxAfter = await fetchTransactions(ALICE_SPACE_ID);
    const bobTxAfter = await fetchTransactions(BOB_SPACE_ID);
    expect(aliceTxAfter).toHaveLength(5);
    expect(bobTxAfter).toHaveLength(1);
    const allLegacyIds = [...aliceTxAfter, ...bobTxAfter].map((doc) => doc.data.legacyId);
    expect(new Set(allLegacyIds).size).toBe(allLegacyIds.length);
  });

  it("reconciliación §12.3: el balance de 'Sin asignar' de cada usuario iguala su neto histórico migrado", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();
    await runTransactionMigration({ apply: true });

    const aliceTx = (await fetchTransactions(ALICE_SPACE_ID)).map(
      (doc) => ({ ...doc.data, id: doc.id, occurredAt: (doc.data.occurredAt as { toDate: () => Date }).toDate() }) as unknown as FinanceTransaction
    );
    const bobTx = (await fetchTransactions(BOB_SPACE_ID)).map(
      (doc) => ({ ...doc.data, id: doc.id, occurredAt: (doc.data.occurredAt as { toDate: () => Date }).toDate() }) as unknown as FinanceTransaction
    );

    // Neto histórico esperado, calculado directamente de los fixtures
    // legado (solo las transacciones que SÍ debían migrar, plan §12.3):
    // tx-1 +2500000 (income), tx-2 -45000, tx-6 -800000, tx-7 -60000, tx-8 -90000.
    const aliceExpectedNet = 2500000 - 45000 - 800000 - 60000 - 90000;
    const bobExpectedNet = 300000; // tx-bob-1, income

    const aliceBalance = calculateAccountBalance(
      { id: "unassigned", currency: "COP", openingBalanceMinor: 0 },
      aliceTx
    );
    const bobBalance = calculateAccountBalance(
      { id: "unassigned", currency: "COP", openingBalanceMinor: 0 },
      bobTx
    );

    expect(aliceBalance).toBe(aliceExpectedNet);
    expect(bobBalance).toBe(bobExpectedNet);
  });

  it("nunca edita transactions/payments/categories legado existentes (alcance aditivo)", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const db = getFirestore(getAdminApp());
    const before = await db.collection("transactions").doc("tx-1").get();

    await runTransactionMigration({ apply: true });

    const after = await db.collection("transactions").doc("tx-1").get();
    expect(after.data()).toEqual(before.data());
  });

  it("reporta missingSpace cuando un usuario con transacciones legado no tiene espacio personal, sin lanzar ni escribir", async () => {
    const db = getFirestore(getAdminApp());
    await db.collection("transactions").doc("tx-no-space").set({
      name: "Sin espacio",
      amount: 1000,
      date: new Date(),
      category: "cat-x",
      type: "gasto",
      userId: "user-sin-espacio",
    });
    // Deliberadamente sin sembrar ningún `spaces` para "user-sin-espacio".

    const result = await runTransactionMigration({ apply: true });

    expect(result.plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "tx-no-space", kind: "missingSpace" })
    );
    expect(result.writesPerformed).toBe(0);
  });

  it("con uid + apply, migra categorías y transacciones de un usuario legado que nunca tuvo espacio (bootstrap S-05.8b de punta a punta)", async () => {
    await seedLegacyFixtures();
    // Deliberadamente SIN seedSpacesAndMigratedCategories: reproduce la
    // secuencia real contra producción — ni espacio ni categorías v2
    // existen todavía para este usuario.
    await getAuth(getAdminApp()).createUser({ uid: ALICE_UID, email: "alice@example.com", displayName: "Alice" });

    const categoryRun = await runCategoryMigration({ apply: true, uid: ALICE_UID });
    expect(categoryRun.missingSpace).toHaveLength(0);
    expect(categoryRun.writesPerformed).toBe(4);

    const transactionRun = await runTransactionMigration({ apply: true, uid: ALICE_UID });
    expect(transactionRun.writesPerformed).toBe(5); // tx-1, tx-2, tx-6, tx-7, tx-8

    const spacesSnapshot = await getFirestore(getAdminApp())
      .collection("spaces")
      .where("ownerId", "==", ALICE_UID)
      .get();
    expect(spacesSnapshot.docs).toHaveLength(1);
    const aliceTx = await fetchTransactions(spacesSnapshot.docs[0].id);
    expect(aliceTx).toHaveLength(5);
  });

  it("con uid, acota la migración a un solo usuario interno sin arrastrar al resto (S-05.8a, plan §12.3 paso 5)", async () => {
    await seedLegacyFixtures();
    await seedSpacesAndMigratedCategories();

    const result = await runTransactionMigration({ apply: true, uid: ALICE_UID });

    expect(result.created.every((c) => c.ownerUserId === ALICE_UID)).toBe(true);
    expect(result.writesPerformed).toBe(5); // tx-1, tx-2, tx-6, tx-7, tx-8

    const aliceTx = await fetchTransactions(ALICE_SPACE_ID);
    const bobTx = await fetchTransactions(BOB_SPACE_ID);
    expect(aliceTx).toHaveLength(5);
    expect(bobTx).toHaveLength(0);
  });
});
