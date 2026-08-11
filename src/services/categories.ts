import { database } from "../database";
import { collection, addDoc, doc, updateDoc, query, where, getDocs, orderBy, QueryDocumentSnapshot, DocumentData } from "firebase/firestore";
import { Category } from "../models/Category";
import { toOptionalDate } from "../utils";
import { requireAuthUser, stripUndefined } from "./helpers";

const mapCategory = (snapshot: QueryDocumentSnapshot<DocumentData>): Category => {
    const data = snapshot.data();
    return {
        id: snapshot.id,
        name: data.name,
        type: data.type,
        icon: data.icon,
        color: data.color,
        userId: data.userId,
        archivedAt: toOptionalDate(data.archivedAt) ?? null,
        createdAt: toOptionalDate(data.createdAt) ?? undefined,
        updatedAt: toOptionalDate(data.updatedAt) ?? undefined,
    };
};

export const createCategory = async (category: Omit<Category, "id">) => {
    try {
        const user = requireAuthUser();
        const now = new Date();

        const payload = stripUndefined({
            ...category,
            userId: user.uid,
            createdAt: now,
            updatedAt: now,
        });

        const docRef = await addDoc(collection(database, "categories"), payload);

        return { id: docRef.id, ...payload };
    } catch (error) {
        console.error("Error al crear la categoría:", error);
        throw error;
    }
}

export const updateCategory = async (
    categoryId: string,
    category: Partial<Pick<Category, "name" | "icon" | "color" | "archivedAt">>
) => {
    try {
        requireAuthUser();

        const payload = stripUndefined({
            ...category,
            updatedAt: new Date(),
        });

        const categoryRef = doc(database, "categories", categoryId);
        await updateDoc(categoryRef, payload);

        return { id: categoryId, ...payload };
    } catch (error) {
        console.error("Error al actualizar la categoría:", error);
        throw error;
    }
}

export const getUserCategories = async (): Promise<Category[]> => {
    try {
        const user = requireAuthUser();
        const q = query(
            collection(database, "categories"),
            where("userId", "==", user.uid),
            orderBy("name", "asc")
        );

        const querySnapshot = await getDocs(q);
        const categories: Category[] = querySnapshot.docs.map(mapCategory);

        return categories;
    } catch (error) {
        console.error("Error al obtener las categorías:", error);
        throw error;
    }
}
