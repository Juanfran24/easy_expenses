// S-06.2 (ADR-0011): migración de pagos legado -> v2 (`spaces/{spaceId}/bills`
// + `spaces/{spaceId}/billOccurrences`).
//
// Depende de que S-05.2 (migración de categorías) ya haya corrido contra el
// mismo proyecto: resuelve cada `Payment.categories[0]` legado contra las
// categorías v2 ya migradas del espacio del usuario, no contra el legado.
//
// Por defecto corre en modo PREVIEW: calcula el plan completo y lo
// imprime/guarda, sin escribir nada. Pasar `--apply` para escribir de
// verdad. Idempotente: cada Bill creado lleva `legacyId`; una segunda
// corrida lo encuentra y omite el par Bill+BillOccurrence completo (no
// duplica).
//
// Alcance (plan §12.2, ADR-0011): un `Payment` con 0 o ≥2 categorías, o con
// categoría irresoluble, NO se migra — queda listado en `needsReview`/
// `unresolvedCategory` para resolución manual.
//
// Uso:
//   Preview (emulador):   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:bills
//   Aplicar (emulador):   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migration:bills -- --apply
//   Contra staging/prod:  GOOGLE_APPLICATION_CREDENTIALS=<ruta> MIGRATION_PROJECT_ID=<proyecto> \
//                         npm run migration:bills [-- --apply]
//   Acotado a un usuario (plan §12.3 paso 5): añadir -- --uid=<uid>
//   (junto a --apply si corresponde) a cualquiera de los usos de arriba.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildMigrationRunRecord } from "../../src/features/migration/migrationRun";
import { runBillMigration } from "./applyBillMigration";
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
  const result = await runBillMigration({ apply, uid });
  const finishedAt = new Date();
  const targetProjectId = resolveTargetProjectId();

  const issueCounts = {
    huerfanos: result.plan.issues.filter((issue) => issue.kind === "orphan").length,
    sinEspacio: result.plan.issues.filter((issue) => issue.kind === "missingSpace").length,
    montoInvalido: result.plan.issues.filter((issue) => issue.kind === "invalidAmount").length,
    fechaInvalida: result.plan.issues.filter((issue) => issue.kind === "invalidDate").length,
    sinResolver: result.plan.issues.filter((issue) => issue.kind === "unresolvedCategory").length,
    pendientesRevision: result.plan.issues.filter((issue) => issue.kind === "needsReview").length,
  };

  const runRecord = buildMigrationRunRecord({
    id: `bills-${apply ? "apply" : "preview"}-${startedAt.toISOString()}`,
    mode: apply ? "apply" : "dry-run",
    targetProjectId,
    startedAt,
    finishedAt,
    writesPerformed: result.writesPerformed,
    summary: {
      candidatos: result.plan.candidates.length,
      creadas: result.created.length,
      yaMigradas: result.skippedAlreadyMigrated.length,
      ...issueCounts,
    },
  });

  console.log(
    `\n${apply ? "Migración de obligaciones (APLICANDO)" : "Preview de migración de obligaciones (sin escribir)"} — proyecto: ${targetProjectId}${uid ? ` — uid: ${uid}` : ""}`
  );
  console.log(formatLine("Pagos candidatos:", result.plan.candidates.length));
  console.log(formatLine(apply ? "Creados (Bill+BillOccurrence):" : "Se crearían:", result.created.length));
  console.log(formatLine("Ya migrados (omitidos):", result.skippedAlreadyMigrated.length));
  console.log(formatLine("Huérfanos:", issueCounts.huerfanos));
  console.log(formatLine("Sin espacio personal:", issueCounts.sinEspacio));
  console.log(formatLine("Monto inválido:", issueCounts.montoInvalido));
  console.log(formatLine("Fecha inválida:", issueCounts.fechaInvalida));
  console.log(formatLine("Categoría sin resolver:", issueCounts.sinResolver));
  console.log(formatLine("Pendientes de revisión manual:", issueCounts.pendientesRevision));

  const outDir = path.resolve(__dirname, "../../migration-reports");
  mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${runRecord.id.replace(/[:.]/g, "-")}.json`);
  writeFileSync(outFile, JSON.stringify({ run: runRecord, issues: result.plan.issues }, null, 2), "utf8");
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
  console.error("La migración de obligaciones falló:", error);
  process.exitCode = 1;
});
