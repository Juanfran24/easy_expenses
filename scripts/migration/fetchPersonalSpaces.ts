import { getFirestore } from "firebase-admin/firestore";
import { getAdminApp } from "./adminApp";

// Mapa ownerId -> spaceId de cada espacio personal. PR-04 ya crea un
// espacio personal por usuario real (`ensurePersonalSpace`); esta
// migración solo lo reutiliza — nunca crea un espacio.
export const fetchPersonalSpacesByOwner = async (): Promise<Map<string, string>> => {
  const db = getFirestore(getAdminApp());
  const snapshot = await db.collection("spaces").where("type", "==", "personal").get();

  const spacesByOwner = new Map<string, string>();
  for (const doc of snapshot.docs) {
    const ownerId = doc.data().ownerId;
    if (typeof ownerId === "string" && ownerId.length > 0) {
      spacesByOwner.set(ownerId, doc.id);
    }
  }
  return spacesByOwner;
};
