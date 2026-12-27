// S-05.2: migración de categorías legado -> v2 (`spaces/{spaceId}/categories`).
//
// Por defecto corre en modo PREVIEW (igual espíritu que el dry-run de
// S-05.1): calcula el plan completo y lo imprime/guarda, sin escribir
// nada. Pasar `--apply` para escribir de verdad. Alcance deliberadamente
// aditivo (decisión consultada con el usuario, ver ADR-0008): esta
// migración NUNCA edita un documento `transactions`/`payments` existente,
// solo crea categorías v2 nuevas — el pendiente heredado de "referencias a
// ids default-*" se resuelve dejando lista la categoría real a la que
// S-05.3 podrá apuntar, no reescribiendo el histórico.
//
// Idempotente: cada categoría creada lleva `legacyId`; una segunda corrida
// la encuentra y la omite (no duplica).
//
// Uso:
//   Preview (emulador):   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:categories
//   Aplicar (emulador):   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:categories -- --apply
//   Contra staging/prod:  GOOGLE_APPLICATION_CREDENTIALS=<ruta> MIGRATION_PROJECT_ID=<proyecto> \
//                         npm run migration:categories [-- --apply]
//   Acotado a un usuario (S-05.8a, plan §12.3 paso 5): añadir -- --uid=<uid>
//   (junto a --apply si corresponde) a cualquiera de los usos de arriba.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildMigrationRunRecord } from "../../src/features/migration/migrationRun";
import { runCategoryMigration } from "./applyCategoryMigration";
import { writeMigrationRun } from "./writeMigrationRun";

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
  const apply = process.argv.includes("--apply");
  const uid = parseUidArg();
  const startedAt = new Date();
  const result = await runCategoryMigration({ apply, uid });
  const finishedAt = new Date();
  const targetProjectId = resolveTargetProjectId();

  const issueCounts = {
    huerfanas: result.plan.issues.filter((issue) => issue.kind === "orphan").length,
    sinResolver: result.plan.issues.filter((issue) => issue.kind === "unresolvedCategory").length,
    pendientesRevision: result.plan.issues.filter((issue) => issue.kind === "needsReview").length,
  };

  const runRecord = buildMigrationRunRecord({
    id: `categories-${apply ? "apply" : "preview"}-${startedAt.toISOString()}`,
    mode: apply ? "apply" : "dry-run",
    targetProjectId,
    startedAt,
    finishedAt,
    writesPerformed: result.writesPerformed,
    summary: {
      candidatos: result.plan.candidates.length,
      creadas: result.created.length,
      yaMigradas: result.skippedAlreadyMigrated.length,
      sinEspacio: result.missingSpace.length,
      ...issueCounts,
    },
  });

  console.log(
    `\n${apply ? "Migración de categorías (APLICANDO)" : "Preview de migración de categorías (sin escribir)"} — proyecto: ${targetProjectId}${uid ? ` — uid: ${uid}` : ""}`
  );
  console.log(formatLine("Categorías candidatas:", result.plan.candidates.length));
  console.log(formatLine(apply ? "Creadas:" : "Se crearían:", result.created.length));
  console.log(formatLine("Ya migradas (omitidas):", result.skippedAlreadyMigrated.length));
  console.log(formatLine("Sin espacio personal:", result.missingSpace.length));
  console.log(formatLine("Huérfanas:", issueCounts.huerfanas));
  console.log(formatLine("Sin resolver:", issueCounts.sinResolver));
  console.log(formatLine("Pendientes de revisión:", issueCounts.pendientesRevision));

  const outDir = path.resolve(__dirname, "../../migration-reports");
  mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${runRecord.id.replace(/[:.]/g, "-")}.json`);
  writeFileSync(
    outFile,
    JSON.stringify(
      { run: runRecord, issues: result.plan.issues, missingSpace: result.missingSpace },
      null,
      2
    ),
    "utf8"
  );
  console.log(`\nInforme completo: ${outFile}`);

  if (apply) {
    await writeMigrationRun(runRecord);
    console.log(`Registro persistido en migrationRuns/${runRecord.id}.`);
  } else {
    console.log(
      "Cero escrituras a Firestore — esto fue solo una vista previa. Repite con --apply para escribir de verdad."
    );
  }
  console.log("");
};

run().catch((error) => {
  console.error("La migración de categorías falló:", error);
  process.exitCode = 1;
});
