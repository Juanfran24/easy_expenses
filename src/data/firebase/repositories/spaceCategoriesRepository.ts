import { collection, doc, getDoc, getDocs, getDocsFromServer, orderBy, query } from "firebase/firestore";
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
