import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { database } from "../../../database";
import { Category } from "../../../models/Category";
import { stripUndefined } from "../../../services/helpers";
import { categoryFromFirestore } from "../converters/category";

export interface NewCategoryInput {
  name: string;
  type: Category["type"];
  icon: string;
  color: string;
}

export interface CategoryUpdateInput {
  name?: string;
  icon?: string;
  color?: string;
  archivedAt?: Date | null;
}

// Plan §11: "los repositorios reciben spaceId y uid; no dependen
// silenciosamente de auth.currentUser". Las categorías v1 todavía viven en
// la colección raíz legado `categories` filtrada por `userId` (ADR-0006: la
// migración a `spaces/{spaceId}/categories` es alcance de PR-05, cuando
// Space exista de verdad) — por eso este repositorio recibe `uid` explícito
// y no `spaceId` todavía. `updateCategory` no necesita `uid`: el documento
// ya viene identificado por `categoryId` y las reglas de Firestore son las
// que autorizan la escritura, no una condición en el cliente.
export const listCategories = async (uid: string): Promise<Category[]> => {
  const q = query(
    collection(database, "categories"),
    where("userId", "==", uid),
    orderBy("name", "asc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(categoryFromFirestore);
};

export const createCategory = async (
  uid: string,
  input: NewCategoryInput
): Promise<Category & { id: string }> => {
  const now = new Date();
  const payload = stripUndefined({
    ...input,
    userId: uid,
    createdAt: now,
    updatedAt: now,
  });

  const docRef = await addDoc(collection(database, "categories"), payload);
  return { id: docRef.id, ...payload };
};

export const updateCategory = async (
  categoryId: string,
  patch: CategoryUpdateInput
): Promise<{ id: string } & CategoryUpdateInput & { updatedAt: Date }> => {
  const payload = stripUndefined({ ...patch, updatedAt: new Date() });
  const categoryRef = doc(database, "categories", categoryId);
  await updateDoc(categoryRef, payload);
  return { id: categoryId, ...payload };
};
