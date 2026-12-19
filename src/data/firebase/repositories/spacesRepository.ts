import { FirebaseError } from "firebase/app";
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  type DocumentSnapshot,
} from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import { Space, SpaceRef, SpaceRole } from "../../../models/Space";
import { spaceFromFirestore } from "../converters/space";
import { spaceRefFromFirestore } from "../converters/spaceRef";

// ADR-0005: la moneda base y la zona horaria se fijan al crear el espacio y
// no son editables después. "Personal" es el único tipo/espacio que crea
// esta sesión (S-04.3) — household/group con más miembros es PR-11.
const DEFAULT_BASE_CURRENCY: CurrencyCode = "COP";
const FALLBACK_TIMEZONE = "America/Bogota";

// Hermes (RN 0.74+/Expo SDK 57) trae ICU completo y soporta
// Intl.DateTimeFormat().resolvedOptions().timeZone, pero un fallback
// explícito evita que un entorno sin datos de zona horaria rompa la
// creación del espacio personal, que solo ocurre una vez por usuario.
const getDeviceTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIMEZONE;
  } catch {
    return FALLBACK_TIMEZONE;
  }
};

export const listUserSpaceRefs = async (uid: string, source?: "server"): Promise<SpaceRef[]> => {
  const snapshot = await (source === "server" ? getDocsFromServer : getDocs)(
    collection(database, "users", uid, "spaceRefs")
  );
  return snapshot.docs.map(spaceRefFromFirestore);
};

export async function getSpaceRefFromServer(uid: string, spaceId: string): Promise<SpaceRef | null> {
  const snapshot = await getDocFromServer(doc(database, "users", uid, "spaceRefs", spaceId));
  return snapshot.exists() ? spaceRefFromFirestore(snapshot) : null;
}

const membershipRef = (uid: string, spaceId: string) => doc(database, "spaces", spaceId, "members", uid);

export async function readSpaceMembershipFromServer(uid: string, spaceId: string): Promise<SpaceRole | null> {
  const snapshot = await getDocFromServer(membershipRef(uid, spaceId));
  return snapshot.exists() ? spaceRefFromFirestore(snapshot).role : null;
}

export function observeSpaceMembership(
  uid: string, spaceId: string, onServerRole: (role: SpaceRole | null) => void, onError: (error: FirebaseError) => void,
): () => void {
  return onSnapshot(membershipRef(uid, spaceId), { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
      onServerRole(snapshot.exists() ? spaceRefFromFirestore(snapshot).role : null);
    }
  }, onError);
}

// Primer repositorio de este PR que recibe un `spaceId` real (plan §11):
// a diferencia de categoriesRepository (todavía anclado a `uid` por
// ADR-0006, la migración de categorías es PR-05), `spaces/{spaceId}` ya
// existe como concepto persistido desde esta sesión.
export const getSpace = async (spaceId: string, source?: "server"): Promise<Space> => {
  const snapshot = await (source === "server" ? getDocFromServer : getDoc)(
    doc(database, "spaces", spaceId)
  );
  if (!snapshot.exists()) {
    throw new Error(`Espacio no encontrado: ${spaceId}`);
  }
  return spaceFromFirestore(snapshot);
};

const findPersonalSpace = async (
  db: typeof database,
  uid: string,
  spaceRef: DocumentSnapshot
): Promise<string | undefined> => {
  const spaceId = spaceRef.id;
  const space = spaceFromFirestore(
    await getDocFromServer(doc(db, "spaces", spaceId))
  );
  if (space.type !== "personal") return;

  const member = await getDocFromServer(doc(db, "spaces", spaceId, "members", uid));
  if (space.ownerId !== uid || spaceRef.data()?.role !== "owner" ||
      member.data()?.role !== "owner") {
    throw new Error("El espacio Personal no tiene una membresía de propietario consistente.");
  }
  return spaceId;
};

// ADR-0005: conservar el ID de un Personal existente, sin usar el orden
// del índice ni la caché como prueba de ausencia. La consulta no es parte
// de la transacción: un cliente antiguo aún puede crear con un ID aleatorio.
export const ensurePersonalSpace = async (
  uid: string,
  displayName: string,
  db = database
): Promise<string> => {
  const timezone = getDeviceTimezone();
  const existingRefs = await getDocsFromServer(collection(db, "users", uid, "spaceRefs"));
  const personalIds = (await Promise.all(
    existingRefs.docs.map((ref) => findPersonalSpace(db, uid, ref))
  )).filter((id) => id !== undefined);
  if (personalIds.length > 1) {
    throw new Error("Hay varios espacios Personales; se requiere revisión antes de continuar.");
  }
  if (personalIds.length === 1) return personalIds[0];

  const spaceId = `personal_${uid}`;
  const spaceDoc = doc(db, "spaces", spaceId);
  const memberDoc = doc(db, "spaces", spaceId, "members", uid);
  const refDoc = doc(db, "users", uid, "spaceRefs", spaceId);

  const concurrentRef = await runTransaction(db, async (tx) => {
    // Las reglas permiten leer el índice propio incluso si falta el doc;
    // leer el espacio ausente exigiría una membresía que aún no existe.
    const ref = await tx.get(refDoc);
    if (ref.exists()) return ref;

    const now = new Date();
    tx.set(spaceDoc, {
      name: "Personal",
      type: "personal",
      baseCurrency: DEFAULT_BASE_CURRENCY,
      timezone,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    tx.set(memberDoc, {
      role: "owner",
      displayNameSnapshot: displayName,
      joinedAt: now,
    });
    tx.set(refDoc, { role: "owner" });
  }).catch(async (error: unknown) => {
    // Las reglas pueden denegar la escritura perdedora como un update
    // antes de que el SDK la trate como conflicto. Solo aceptar un ganador
    // si el índice ya existe en servidor; se verifica abajo su membresía.
    if (!(error instanceof FirebaseError) || error.code !== "permission-denied") throw error;
    const ref = await getDocFromServer(refDoc);
    if (!ref.exists()) throw error;
    return ref;
  });

  if (concurrentRef && !(await findPersonalSpace(db, uid, concurrentRef))) {
    throw new Error("El ID reservado para Personal corresponde a otro tipo de espacio.");
  }
  return spaceId;
};
