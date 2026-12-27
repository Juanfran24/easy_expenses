import { getFirestore } from "firebase-admin/firestore";
import { CutoverFlag, DataSchemaVersion } from "../../src/models/CutoverFlag";
import { getAdminApp } from "./adminApp";

// S-05.8a (plan §12.3 pasos 6/8). Desde S-INS.3, el cliente también puede
// CREAR su propio flag en schemaVersion 2 (`ensureCutoverFlag`,
// src/data/firebase/repositories/cutoverFlagsRepository.ts) — este script
// (Admin SDK, ignora las reglas) sigue siendo el ÚNICO camino para
// `schemaVersion: 1` (rollback, plan §12.3: "reversible mediante
// exportación", el respaldo de exportBackup.ts es el que hace segura esta
// reversión) y para reactivar/corregir el flag de un usuario ya existente a
// mano. `set` sin merge: cada llamada reemplaza el documento completo, nunca
// deja campos de un estado anterior colgando.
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
