import { getFirestore } from "firebase-admin/firestore";
import { MigrationRun } from "../../src/models/MigrationRun";
import { getAdminApp } from "./adminApp";

// Único punto del repo que persiste `migrationRuns/{runId}` de verdad
// (ADR-0007 lo dejó pendiente para "el primer run en modo apply" — este es).
// Vía Admin SDK: `migrationRuns` no tiene reglas propias a propósito (cae
// en el deny-by-default de firestore.rules), así que ningún cliente podría
// escribir aquí aunque quisiera.
export const writeMigrationRun = async (run: MigrationRun): Promise<void> => {
  const db = getFirestore(getAdminApp());
  await db.collection("migrationRuns").doc(run.id).set(run);
};
