import { getFirestore } from "firebase-admin/firestore";
import { CutoverFlag, DataSchemaVersion } from "../../src/models/CutoverFlag";
import { getAdminApp } from "./adminApp";

// S-05.8a (plan §12.3 pasos 6/8): único punto de escritura real de
// `cutoverFlags/{uid}` — `firestore.rules` fija `allow write: if false` para
// cualquier cliente, así que esto (Admin SDK, ignora las reglas) es
// deliberadamente el ÚNICO camino. `schemaVersion: 2` activa v2 para ese
// uid; `schemaVersion: 1` revierte a v1 (rollback, plan §12.3: "reversible
// mediante exportación", el respaldo de exportBackup.ts es el que hace
// segura esta reversión). `set` sin merge: cada llamada reemplaza el
// documento completo, nunca deja campos de un estado anterior colgando.
export const setCutoverFlag = async (
  uid: string,
  schemaVersion: DataSchemaVersion
): Promise<CutoverFlag> => {
  const db = getFirestore(getAdminApp());
  const activatedAt = schemaVersion === 2 ? new Date() : null;

  await db
    .collection("cutoverFlags")
    .doc(uid)
    .set({ uid, schemaVersion, activatedAt });

  return { uid, schemaVersion, activatedAt: activatedAt ?? undefined };
};
