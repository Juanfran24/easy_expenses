import { CutoverFlag } from "../../models/CutoverFlag";

export type DataVersion = "v1" | "v2";

// Plan §12.3 pasos 6/8 (S-05.8a): decide qué pantallas de Transacciones usar
// a partir del `CutoverFlag` del uid actual. Puro y separado del hook que lo
// consume (useDataVersion.ts) para poder probarlo sin React Query ni
// Firestore — mismo patrón que el resto de selectores puros del repo
// (dryRunReport, categoryMigrationPlan). Sin documento (`null`, el caso
// normal hoy para el 100% de usuarios reales) o con `schemaVersion: 1`
// resuelve "v1": v2 es siempre opt-in explícito, nunca el default.
export const resolveDataVersion = (
  flag: CutoverFlag | null | undefined
): DataVersion => (flag?.schemaVersion === 2 ? "v2" : "v1");
