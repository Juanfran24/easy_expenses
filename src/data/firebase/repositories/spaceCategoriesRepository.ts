import { collection, doc, getDoc, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import { database } from "../../../database";
import { normalizeCategoryName } from "../../../features/categories/suggestedCategories";
import { SpaceCategory } from "../../../models/SpaceCategory";
import { spaceCategoryFromFirestore } from "../converters/spaceCategory";
import { confirmWrite, listFromServer, newDocument, onLateWrite, UnconfirmedWriteError, WriteAttempt } from "../documentAccess";

// ADR-0008 dejó deliberadamente sin construir el converter/repositorio de
// lectura cliente de SpaceCategory ("se construyen cuando exista un
// consumidor real"). S-05.4 fue ese primer consumidor (solo el getter
// puntual que la invariante "categoría corresponde al tipo" necesitaba);
// S-05.5 (formulario v2) es quien sí necesita listar todas las categorías
// del espacio para el selector, así que se completa aquí el CRUD de lectura.
export const getSpaceCategory = async (
  spaceId: string,
  categoryId: string
): Promise<SpaceCategory> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "categories", categoryId));
  if (!snapshot.exists()) {
    throw new Error(`Categoría no encontrada: ${categoryId}`);
  }
  return spaceCategoryFromFirestore(snapshot);
};

export const listSpaceCategories = async (
  spaceId: string
): Promise<SpaceCategory[]> => {
  const q = query(
    collection(database, "spaces", spaceId, "categories"),
    orderBy("name", "asc")
  );
  return listFromServer(q, spaceCategoryFromFirestore);
};

type CategoryDetails = Pick<SpaceCategory, "name" | "icon" | "color">;
export type NewSpaceCategory = CategoryDetails & Pick<SpaceCategory, "type"> & { attempt?: WriteAttempt };
export type SpaceCategoryChange =
  | { kind: "edit"; details: CategoryDetails }
  | { kind: "archive"; archived: boolean };

// Las categorías sugeridas se agregan sin formulario: aquí se recuerda el intento
// hasta que el servidor responda, para que repetir el nombre no cree otra.
const unconfirmedAttempts = new Map<string, WriteAttempt>();

export async function createSpaceCategory(spaceId: string, uid: string, { attempt: ownAttempt, ...input }: NewSpaceCategory): Promise<SpaceCategory> {
  const attemptKey = [uid, spaceId, input.type, normalizeCategoryName(input.name)].join("/");
  const attempt = ownAttempt ?? unconfirmedAttempts.get(attemptKey) ?? {};
  const { ref, createdAt } = newDocument(collection(database, "spaces", spaceId, "categories"), attempt);
  const data = { ...input, name: input.name.trim(), archivedAt: null, createdBy: uid, createdAt, updatedAt: new Date(), schemaVersion: 2 as const };
  try {
    await confirmWrite(setDoc(ref, data));
  } catch (error) {
    onLateWrite(error, () => unconfirmedAttempts.delete(attemptKey));
    if (error instanceof UnconfirmedWriteError) unconfirmedAttempts.set(attemptKey, attempt);
    throw error;
  }
  return { id: ref.id, ...data };
}

export async function updateSpaceCategory(spaceId: string, categoryId: string, change: SpaceCategoryChange) {
  const updatedAt = new Date();
  const patch = change.kind === "edit"
    ? { ...change.details, name: change.details.name.trim(), updatedAt }
    : { archivedAt: change.archived ? updatedAt : null, updatedAt };
  await confirmWrite(updateDoc(doc(database, "spaces", spaceId, "categories", categoryId), patch));
  return patch;
}
