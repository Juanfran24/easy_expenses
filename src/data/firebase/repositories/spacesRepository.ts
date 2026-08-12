import { collection, doc, getDoc, getDocs, writeBatch } from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import { Space, SpaceRef } from "../../../models/Space";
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

export const listUserSpaceRefs = async (uid: string): Promise<SpaceRef[]> => {
  const snapshot = await getDocs(collection(database, "users", uid, "spaceRefs"));
  return snapshot.docs.map(spaceRefFromFirestore);
};

// Primer repositorio de este PR que recibe un `spaceId` real (plan §11):
// a diferencia de categoriesRepository (todavía anclado a `uid` por
// ADR-0006, la migración de categorías es PR-05), `spaces/{spaceId}` ya
// existe como concepto persistido desde esta sesión.
export const getSpace = async (spaceId: string): Promise<Space> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId));
  if (!snapshot.exists()) {
    throw new Error(`Espacio no encontrado: ${spaceId}`);
  }
  return spaceFromFirestore(snapshot);
};

// ADR-0005: todo usuario recibe un espacio personal automáticamente al
// registrarse. Idempotente por diseño (comprueba `spaceRefs` antes de
// escribir) para que un doble disparo del bootstrap, o un usuario que ya
// tiene espacio, no cree uno nuevo cada vez. `spaces/{id}`,
// `spaces/{id}/members/{uid}` y `users/{uid}/spaceRefs/{id}` se escriben en
// un solo batch atómico (plan §10: "cualquier backend que acepte una
// invitación debe actualizar ambos documentos de forma atómica" — la misma
// regla aplica a la creación inicial del propio owner).
export const ensurePersonalSpace = async (
  uid: string,
  displayName: string
): Promise<string> => {
  const existingRefs = await getDocs(collection(database, "users", uid, "spaceRefs"));
  if (!existingRefs.empty) {
    return existingRefs.docs[0].id;
  }

  const now = new Date();
  const spaceDocRef = doc(collection(database, "spaces"));

  const batch = writeBatch(database);
  batch.set(spaceDocRef, {
    name: "Personal",
    type: "personal",
    baseCurrency: DEFAULT_BASE_CURRENCY,
    timezone: getDeviceTimezone(),
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
  });
  batch.set(doc(database, "spaces", spaceDocRef.id, "members", uid), {
    role: "owner",
    displayNameSnapshot: displayName,
    joinedAt: now,
  });
  batch.set(doc(database, "users", uid, "spaceRefs", spaceDocRef.id), {
    role: "owner",
  });

  await batch.commit();
  return spaceDocRef.id;
};
