import { doc, getDoc } from "firebase/firestore";
import { database } from "../../../database";
import { CutoverFlag } from "../../../models/CutoverFlag";
import { cutoverFlagFromFirestore } from "../converters/cutoverFlag";

// Plan §12.3 pasos 6/8 (S-05.8a): lectura, únicamente. La escritura real es
// del Admin SDK de migración (S-05.8b, scripts/migration/setCutoverFlag.ts) —
// `firestore.rules` fija `cutoverFlags/{uid}`: `allow write: if false` para
// cualquier cliente, sin excepción. `null` (documento inexistente) es el
// caso normal hoy para el 100% de usuarios reales: significa "sin activar,
// sigue en v1", no un error.
export const getCutoverFlag = async (uid: string): Promise<CutoverFlag | null> => {
  const snapshot = await getDoc(doc(database, "cutoverFlags", uid));
  if (!snapshot.exists()) {
    return null;
  }
  return cutoverFlagFromFirestore(snapshot);
};
