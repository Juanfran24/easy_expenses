// Plan §10/§12.1: registro auditable de cada corrida de migración
// (`migrationRuns/{runId}`). S-05.1 lo define y lo produce en memoria para
// el modo "dry-run" (cero escrituras, ver src/features/migration/migrationRun.ts);
// el modo "apply" (S-05.2 en adelante) es el que de verdad persiste el
// documento en Firestore vía Admin SDK.
export type MigrationRunMode = "dry-run" | "apply";

export interface MigrationRunSummary {
  usersCount: number;
  documentCounts: {
    transactions: number;
    payments: number;
    categories: number;
  };
  orphans: number;
  nonIntegerAmounts: number;
  unresolvedCategories: number;
  needsReview: number;
  duplicateIds: number;
}

export interface MigrationRun {
  id: string;
  mode: MigrationRunMode;
  targetProjectId: string;
  startedAt: Date;
  finishedAt: Date;
  writesPerformed: number;
  summary: MigrationRunSummary;
  schemaVersion: 2;
}
