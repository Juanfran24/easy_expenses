import { doc, getDoc, getDocFromServer, setDoc } from "firebase/firestore";
import { database } from "../../../database";
import { CutoverFlag } from "../../../models/CutoverFlag";
import { cutoverFlagFromFirestore } from "../converters/cutoverFlag";

// Plan §12.3 pasos 6/8 (S-05.8a). `null` (documento inexistente) significa
// "sin activar, sigue en v1" — no es un error. Revertir a v1 sigue siendo
// exclusivo del Admin SDK (scripts/migration/setCutoverFlag.ts); crear en
// v2 ahora también puede hacerlo el propio dueño, ver `ensureCutoverFlag`.
export const getCutoverFlag = async (uid: string): Promise<CutoverFlag | null> => {
  const snapshot = await getDoc(doc(database, "cutoverFlags", uid));
  if (!snapshot.exists()) {
    return null;
  }
  return cutoverFlagFromFirestore(snapshot);
};

// El gate de inicio no puede aceptar un v2 cacheado tras un rollback.
export const getCutoverFlagFromServer = async (uid: string): Promise<CutoverFlag | null> => {
  const snapshot = await getDocFromServer(doc(database, "cutoverFlags", uid));
  return snapshot.exists() ? cutoverFlagFromFirestore(snapshot) : null;
};

// S-INS.3 (ADR-0012 cambió el plan a "sin migración: cada usuario se
// re-registra directo en v2" — antes de esta sesión, ningún registro nuevo
// tenía forma de terminar en v2 sin que alguien corriera a mano el script de
// Admin SDK para cada persona, hallazgo real de la primera prueba en
// dispositivo del release de PR-10). Bootstrap idempotente, mismo patrón que
// `ensurePersonalSpace`/`ensureUnassignedAccount`: si el usuario ya tiene un
// flag (autoactivado antes, o fijado por el Admin SDK), no lo toca; si no
// tiene ninguno, lo crea en schemaVersion 2. `firestore.rules` solo permite
// CREAR el propio flag en schemaVersion 2, nunca editarlo ni borrarlo.
export const ensureCutoverFlag = async (uid: string): Promise<CutoverFlag> => {
  const existing = await getCutoverFlag(uid);
  if (existing) {
    return existing;
  }

  const flag: CutoverFlag = { uid, schemaVersion: 2, activatedAt: new Date() };
  await setDoc(doc(database, "cutoverFlags", uid), flag);
  return flag;
};
