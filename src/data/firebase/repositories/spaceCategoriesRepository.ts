import { doc, getDoc } from "firebase/firestore";
import { database } from "../../../database";
import { SpaceCategory } from "../../../models/SpaceCategory";
import { spaceCategoryFromFirestore } from "../converters/spaceCategory";

// ADR-0008 dejó deliberadamente sin construir el converter/repositorio de
// lectura cliente de SpaceCategory ("se construyen cuando exista un
// consumidor real"). S-05.4 es ese consumidor: transactionsRepository
// necesita resolver la categoría real referenciada para validar la
// invariante "la categoría debe corresponder al tipo de transacción" (plan
// §9.1) antes de escribir — no hay reglas de Firestore que lo hagan por su
// cuenta todavía. Solo el getter puntual que esa invariante necesita, no el
// CRUD completo (listar/crear/archivar categorías v2 sigue siendo S-05.5+).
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
