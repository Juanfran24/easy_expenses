import {
  MigrationRun,
  MigrationRunMode,
  MigrationRunSummary,
} from "../../models/MigrationRun";
import { DryRunReport } from "./dryRunReport";

export interface BuildMigrationRunInput {
  id: string;
  mode: MigrationRunMode;
  targetProjectId: string;
  startedAt: Date;
  finishedAt: Date;
  writesPerformed: number;
  report: DryRunReport;
}

// Plan §12.1: toda corrida es auditable (`migrationRuns/{runId}`); el
// cierre de S-05.1 exige "cero escrituras" para el modo dry-run. Se valida
// aquí como invariante, no solo se documenta, para que un futuro bug no
// pueda registrar un dry-run que en realidad escribió algo.
export const buildMigrationRunRecord = (input: BuildMigrationRunInput): MigrationRun => {
  if (input.mode === "dry-run" && input.writesPerformed !== 0) {
    throw new Error(
      `Un run en modo dry-run no puede reportar escrituras: writesPerformed=${input.writesPerformed}`
    );
  }

  const summary: MigrationRunSummary = {
    usersCount: input.report.users.length,
    documentCounts: input.report.documentCounts,
    orphans: input.report.summary.orphans,
    nonIntegerAmounts: input.report.summary.nonIntegerAmounts,
    unresolvedCategories: input.report.summary.unresolvedCategories,
    needsReview: input.report.summary.needsReview,
    duplicateIds: input.report.summary.duplicateIds,
  };

  return {
    id: input.id,
    mode: input.mode,
    targetProjectId: input.targetProjectId,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    writesPerformed: input.writesPerformed,
    summary,
    schemaVersion: 2,
  };
};
