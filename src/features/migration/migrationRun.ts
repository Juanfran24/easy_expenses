import {
  MigrationRun,
  MigrationRunMode,
  MigrationRunSummary,
} from "../../models/MigrationRun";

export interface BuildMigrationRunInput {
  id: string;
  mode: MigrationRunMode;
  targetProjectId: string;
  startedAt: Date;
  finishedAt: Date;
  writesPerformed: number;
  summary: MigrationRunSummary;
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

  return {
    id: input.id,
    mode: input.mode,
    targetProjectId: input.targetProjectId,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    writesPerformed: input.writesPerformed,
    summary: input.summary,
    schemaVersion: 2,
  };
};
