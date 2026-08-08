import { database, auth } from "../database";
import { collection, addDoc, query, where, getDocs, orderBy, QueryDocumentSnapshot, DocumentData } from "firebase/firestore";
import { Category } from "../models/Category";
import { toDate } from "../utils";

const mapCategory = (snapshot: QueryDocumentSnapshot<DocumentData>): Category => {
    const data = snapshot.data();
    return {
        id: snapshot.id,
        name: data.name,
        type: data.type,
        icon: data.icon,
        color: data.color,
        userId: data.userId,
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
    };
};

export const createCategory = async (category: Omit<Category, "id">) => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("Usuario no autenticado");

        category.userId = user.uid;
        
        if (!category.createdAt) category.createdAt = new Date();
        if (!category.updatedAt) category.updatedAt = new Date();

        const docRef = await addDoc(collection(database, "categories"), category);
        
        const newCategory = {
            id: docRef.id,
            ...category
        };

        return newCategory;
    } catch (error) {
        console.error("Error al crear la categoría:", error);
        throw error;
    }
}

export const getUserCategories = async (): Promise<Category[]> => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("Usuario no autenticado");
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
