// Plan §10/§12.1: registro auditable de cada corrida de migración
// (`migrationRuns/{runId}`). S-05.1 lo define y lo produce en memoria para
// el modo "dry-run" (cero escrituras, ver src/features/migration/migrationRun.ts);
// el modo "apply" (S-05.2 en adelante) es el que de verdad persiste el
// documento en Firestore vía Admin SDK.
export type MigrationRunMode = "dry-run" | "apply";

// Conteos libres por corrida (S-05.2, revisión de diseño sobre S-05.1): cada
// tipo de migración (categorías, transacciones, obligaciones...) reporta
// conteos distintos y relevantes solo a lo que migra — forzar una forma
// fija de antemano (S-05.1 lo intentó con `documentCounts`/`orphans`/etc.
// literales) obligaba a inventar campos sin sentido para el siguiente
// consumidor real. Cada script arma su propio `Record<string, number>`.
export type MigrationRunSummary = Record<string, number>;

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
