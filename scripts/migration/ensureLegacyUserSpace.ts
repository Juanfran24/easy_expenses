import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { buildPersonalSpaceBootstrap } from "../../src/features/migration/spaceBootstrap";
import { UNASSIGNED_ACCOUNT_ID } from "../../src/models/Account";
import { getAdminApp } from "./adminApp";

// S-05.8b: réplica del lado servidor de ensurePersonalSpace +
// ensureUnassignedAccount (AuthProvider.tsx, S-04.3/S-04.4) para un usuario
// legado real — descubierto en vivo contra producción: `spaces` está vacía
// para los 14 usuarios reales porque la app instalada todavía es pre-PR-04,
// así que ese bootstrap client-side nunca corrió. Sin esto, migrar
// categorías/transacciones de un usuario interno no tendría dónde escribir.
// Idempotente: si el uid ya tiene un espacio personal (p. ej. porque abrió
// la app v2 real después de esta sesión), no crea nada y devuelve el
// existente. Comprueba `spaces` por `ownerId`+`type` — no `spaceRefs` como
// el cliente (ensurePersonalSpace): el cliente usa ese índice porque las
// Security Rules le impiden consultar `spaces` directo por dueño; el Admin
// SDK no tiene esa restricción, y es exactamente el mismo criterio que ya
// usa fetchPersonalSpacesByOwner.ts para decidir quién tiene espacio.
export const ensureLegacyUserSpace = async (uid: string): Promise<string> => {
  const db = getFirestore(getAdminApp());

  const existingSpaces = await db
    .collection("spaces")
    .where("ownerId", "==", uid)
    .where("type", "==", "personal")
    .limit(1)
    .get();
  if (!existingSpaces.empty) {
    return existingSpaces.docs[0].id;
  }

  const authUser = await getAuth(getAdminApp()).getUser(uid);
  const displayName = authUser.displayName ?? authUser.email ?? "Usuario";

  const spaceRef = db.collection("spaces").doc();
  const bootstrap = buildPersonalSpaceBootstrap(spaceRef.id, uid, displayName, new Date());

  const batch = db.batch();
  batch.set(spaceRef, bootstrap.spaceDoc);
  batch.set(spaceRef.collection("members").doc(uid), bootstrap.memberDoc);
  batch.set(
    db.collection("users").doc(uid).collection("spaceRefs").doc(spaceRef.id),
    bootstrap.spaceRefDoc
  );
  batch.set(spaceRef.collection("accounts").doc(UNASSIGNED_ACCOUNT_ID), bootstrap.accountDoc);
  await batch.commit();

  return spaceRef.id;
};
