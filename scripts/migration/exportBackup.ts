// S-05.8a: script de respaldo (plan §12.3 paso 4: "exportar respaldo antes
// de cualquier escritura real"). Lee las tres colecciones legado completas
// (o acotadas a un uid) vía Admin SDK y las vuelca tal cual a un archivo
// JSON local — a diferencia de dryRun.ts (que reporta CONTEOS y hallazgos,
// no los documentos), esto guarda los DOCUMENTOS completos: la fotografía
// de restauración manual que un cutover real necesita tener en mano antes
// de escribir nada. Cero escrituras a Firestore, igual criterio que
// dryRun.ts — solo lee.
//
// Uso:
//   Contra el emulador:   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:export-backup
//   Contra staging/prod:  GOOGLE_APPLICATION_CREDENTIALS=<ruta-service-account.json> \
//                         MIGRATION_PROJECT_ID=<proyecto> npm run migration:export-backup
//   Acotado a un usuario (plan §12.3 paso 5): añadir -- --uid=<uid> a
//   cualquiera de los usos de arriba.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { filterLegacyDatasetByUid } from "../../src/features/migration/legacyDocs";
import { fetchLegacyDataset } from "./fetchLegacyCollections";

const parseUidArg = (): string | undefined =>
  process.argv.find((arg) => arg.startsWith("--uid="))?.slice("--uid=".length);

const resolveTargetProjectId = (): string => {
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return `emulator (${process.env.FIRESTORE_EMULATOR_HOST})`;
  }
  return (
    process.env.MIGRATION_PROJECT_ID ?? process.env.EXPO_PUBLIC_PROJECT_ID ?? "desconocido"
  );
};

const run = async (): Promise<void> => {
  const uid = parseUidArg();
  const startedAt = new Date();
  const fullDataset = await fetchLegacyDataset();
  const dataset = uid ? filterLegacyDatasetByUid(fullDataset, uid) : fullDataset;
  const targetProjectId = resolveTargetProjectId();

  console.log(
    `\nRespaldo de datos legado — proyecto: ${targetProjectId}${uid ? ` — uid: ${uid}` : ""}`
  );
  console.log(`  Transacciones: ${dataset.transactions.length}`);
  console.log(`  Pagos:         ${dataset.payments.length}`);
  console.log(`  Categorías:    ${dataset.categories.length}`);

  const outDir = path.resolve(__dirname, "../../migration-reports");
  mkdirSync(outDir, { recursive: true });
  const fileTag = uid ? `uid-${uid}` : "all-users";
  const outFile = path.join(
    outDir,
    `backup-${fileTag}-${startedAt.toISOString().replace(/[:.]/g, "-")}.json`
  );
  writeFileSync(
    outFile,
    JSON.stringify(
      { exportedAt: startedAt.toISOString(), targetProjectId, uid: uid ?? null, dataset },
      null,
      2
    ),
    "utf8"
  );

  console.log(`\nRespaldo completo (documentos íntegros, no solo conteos): ${outFile}`);
  console.log("Cero escrituras a Firestore — este script solo leyó datos.\n");
};

run().catch((error) => {
  console.error("El respaldo falló:", error);
  process.exitCode = 1;
});
