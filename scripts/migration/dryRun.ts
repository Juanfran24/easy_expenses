// S-05.1: script de migración en modo dry-run (plan §12.3 paso 3). Lee
// TODAS las colecciones legado (Admin SDK, cross-user) y produce un
// informe de qué pasaría en una migración real, sin escribir nada — ni a
// las colecciones legado, ni al árbol v2, ni a `migrationRuns`. El registro
// de la corrida (`MigrationRun`) se calcula igual que lo hará un run real
// (S-05.2 en adelante), pero en dry-run solo se imprime y se guarda en un
// archivo local; persistirlo en Firestore es trabajo de un run en modo
// "apply", no de este.
//
// Uso:
//   Contra el emulador:  npm run emulators   (en otra terminal)
//                         FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:dry-run
//   Contra staging/prod:  GOOGLE_APPLICATION_CREDENTIALS=<ruta-service-account.json> \
//                         MIGRATION_PROJECT_ID=easy-expenses-staging npm run migration:dry-run
//   Acotado a un usuario (S-05.8a, plan §12.3 paso 5): añadir --uid=<uid> a
//   cualquiera de los usos de arriba — reporta solo los documentos de ese
//   usuario, sin arrastrar al resto.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildDryRunReport } from "../../src/features/migration/dryRunReport";
import { filterLegacyDatasetByUid } from "../../src/features/migration/legacyDocs";
import { buildMigrationRunRecord } from "../../src/features/migration/migrationRun";
import { fetchLegacyDataset } from "./fetchLegacyCollections";

const formatLine = (label: string, value: number) => `  ${label.padEnd(28)} ${value}`;

const resolveTargetProjectId = (): string => {
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return `emulator (${process.env.FIRESTORE_EMULATOR_HOST})`;
  }
  return (
    process.env.MIGRATION_PROJECT_ID ?? process.env.EXPO_PUBLIC_PROJECT_ID ?? "desconocido"
  );
};

const parseUidArg = (): string | undefined =>
  process.argv.find((arg) => arg.startsWith("--uid="))?.slice("--uid=".length);

const run = async (): Promise<void> => {
  const uid = parseUidArg();
  const startedAt = new Date();
  const fullDataset = await fetchLegacyDataset();
  const dataset = uid ? filterLegacyDatasetByUid(fullDataset, uid) : fullDataset;
  const report = buildDryRunReport(dataset);
  const finishedAt = new Date();
  const targetProjectId = resolveTargetProjectId();

  const runRecord = buildMigrationRunRecord({
    id: `dry-run-${startedAt.toISOString()}`,
    mode: "dry-run",
    targetProjectId,
    startedAt,
    finishedAt,
    writesPerformed: 0,
    summary: {
      usersCount: report.users.length,
      transactions: report.documentCounts.transactions,
      payments: report.documentCounts.payments,
      categories: report.documentCounts.categories,
      orphans: report.summary.orphans,
      nonIntegerAmounts: report.summary.nonIntegerAmounts,
      unresolvedCategories: report.summary.unresolvedCategories,
      needsReview: report.summary.needsReview,
      duplicateIds: report.summary.duplicateIds,
    },
  });

  console.log(
    `\nDry-run de migración — proyecto: ${targetProjectId}${uid ? ` — uid: ${uid}` : ""}`
  );
  console.log(formatLine("Usuarios encontrados:", report.users.length));
  console.log(formatLine("Transacciones:", report.documentCounts.transactions));
  console.log(formatLine("Pagos:", report.documentCounts.payments));
  console.log(formatLine("Categorías:", report.documentCounts.categories));
  console.log(formatLine("Huérfanos:", report.summary.orphans));
  console.log(formatLine("Montos no enteros:", report.summary.nonIntegerAmounts));
  console.log(formatLine("Categorías sin resolver:", report.summary.unresolvedCategories));
  console.log(formatLine("Pendientes de revisión:", report.summary.needsReview));
  console.log(formatLine("Ids duplicados:", report.summary.duplicateIds));

  const outDir = path.resolve(__dirname, "../../migration-reports");
  mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${runRecord.id.replace(/[:.]/g, "-")}.json`);
  writeFileSync(outFile, JSON.stringify({ run: runRecord, issues: report.issues }, null, 2), "utf8");

  console.log(`\nInforme completo (incluye cada hallazgo): ${outFile}`);
  console.log("Cero escrituras a Firestore — este script solo leyó datos.\n");
};

run().catch((error) => {
  console.error("Dry-run falló:", error);
  process.exitCode = 1;
});
