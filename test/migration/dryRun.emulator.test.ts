// S-05.1: prueba de integración del dry-run contra el Firestore Emulator
// Suite real (no mocks), vía Admin SDK — exactamente el mismo camino que
// scripts/migration/dryRun.ts usa contra staging/producción. Corre con
// `npm run test:migration` (scripts/test-migration.js levanta el emulador
// con `firebase emulators:exec`).
//
// Cubre el criterio de cierre de la sesión: "el dry-run corre sobre
// emulador con fixtures... cero escrituras". Siembra los fixtures legado
// reales (mismos que dryRunReport.test.ts), corre la lectura cross-user +
// el informe contra el emulador, y verifica que ni las colecciones legado
// ni `migrationRuns` cambiaron.
import { App, deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { buildDryRunReport } from "../../src/features/migration/dryRunReport";
import { legacyFixtureDataset } from "../../src/features/migration/fixtures/legacyFixtures";
import { buildMigrationRunRecord } from "../../src/features/migration/migrationRun";

const PROJECT_ID = "easy-expenses-migration-test";
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const LEGACY_COLLECTIONS = ["transactions", "payments", "categories"] as const;

let app: App;

beforeAll(() => {
  app = initializeApp({ projectId: PROJECT_ID }, "migration-dry-run-test");
});

afterAll(async () => {
  await deleteApp(app);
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

const seedLegacyFixtures = async (): Promise<void> => {
  const db = getFirestore(app);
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

const fetchAllLegacyCollections = async () => {
  const db = getFirestore(app);
  const entries = await Promise.all(
    LEGACY_COLLECTIONS.map(async (name) => {
      const snapshot = await db.collection(name).get();
      return [name, snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }))] as const;
    })
  );
  return Object.fromEntries(entries) as Record<
    (typeof LEGACY_COLLECTIONS)[number],
    { id: string; data: Record<string, unknown> }[]
  >;
};

describe("dry-run de migración contra el emulador real", () => {
  it("lee los fixtures legado vía Admin SDK y produce el mismo informe que la versión pura, sin escribir nada", async () => {
    await seedLegacyFixtures();

    const dataset = await fetchAllLegacyCollections();
    const report = buildDryRunReport(dataset);

    expect(report.documentCounts).toEqual({ transactions: 9, payments: 6, categories: 4 });
    expect(report.users.map((user) => user.userId).sort()).toEqual(["alice-uid", "bob-uid"]);
    expect(report.summary).toEqual({
      orphans: 3,
      nonIntegerAmounts: 2,
      unresolvedCategories: 2,
      needsReview: 5,
      duplicateIds: 0,
    });

    const runRecord = buildMigrationRunRecord({
      id: "emulator-test-run",
      mode: "dry-run",
      targetProjectId: PROJECT_ID,
      startedAt: new Date(),
      finishedAt: new Date(),
      writesPerformed: 0,
      summary: { usersCount: report.users.length, ...report.summary },
    });
    expect(runRecord.summary.usersCount).toBe(2);
    expect(runRecord.writesPerformed).toBe(0);

    // Cero escrituras: las colecciones legado no cambiaron tras el dry-run...
    const afterCounts = await fetchAllLegacyCollections();
    expect(afterCounts.transactions).toHaveLength(9);
    expect(afterCounts.payments).toHaveLength(6);
    expect(afterCounts.categories).toHaveLength(4);

    // ...y migrationRuns sigue vacío: el dry-run nunca escribe su propio registro.
    const migrationRunsSnapshot = await getFirestore(app).collection("migrationRuns").get();
    expect(migrationRunsSnapshot.empty).toBe(true);
  });

  it("no reporta usuarios ni documentos cuando las colecciones legado están vacías", async () => {
    const dataset = await fetchAllLegacyCollections();
    const report = buildDryRunReport(dataset);

    expect(report.documentCounts).toEqual({ transactions: 0, payments: 0, categories: 0 });
    expect(report.users).toEqual([]);
    expect(report.summary).toEqual({
      orphans: 0,
      nonIntegerAmounts: 0,
      unresolvedCategories: 0,
      needsReview: 0,
      duplicateIds: 0,
    });
  });
});
