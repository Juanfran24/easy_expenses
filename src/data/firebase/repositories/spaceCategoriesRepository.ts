import { collection, doc, getDoc, getDocs, getDocsFromServer, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import { database } from "../../../database";
import { SpaceCategory } from "../../../models/SpaceCategory";
import { spaceCategoryFromFirestore } from "../converters/spaceCategory";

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

export const listSpaceCategories = async (spaceId: string, source?: "server"): Promise<SpaceCategory[]> => {
  const q = query(
    collection(database, "spaces", spaceId, "categories"),
    orderBy("name", "asc")
  );
  const snapshot = await (source === "server" ? getDocsFromServer : getDocs)(q);
  return snapshot.docs.map(spaceCategoryFromFirestore);
};

type CategoryDetails = Pick<SpaceCategory, "name" | "icon" | "color">;
export type NewSpaceCategory = CategoryDetails & Pick<SpaceCategory, "type">;
export type SpaceCategoryChange =
  | { kind: "edit"; details: CategoryDetails }
  | { kind: "archive"; archived: boolean };

export async function createSpaceCategory(spaceId: string, uid: string, input: NewSpaceCategory): Promise<SpaceCategory> {
  const ref = doc(collection(database, "spaces", spaceId, "categories"));
  const now = new Date();
  const data = { ...input, name: input.name.trim(), archivedAt: null, createdBy: uid, createdAt: now, updatedAt: now, schemaVersion: 2 as const };
  await setDoc(ref, data);
  return { id: ref.id, ...data };
}

export async function updateSpaceCategory(spaceId: string, categoryId: string, change: SpaceCategoryChange) {
  const updatedAt = new Date();
  const patch = change.kind === "edit"
    ? { ...change.details, name: change.details.name.trim(), updatedAt }
    : { archivedAt: change.archived ? updatedAt : null, updatedAt };
  await updateDoc(doc(database, "spaces", spaceId, "categories", categoryId), patch);
  return patch;
}
