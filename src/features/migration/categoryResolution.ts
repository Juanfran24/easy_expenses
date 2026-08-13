import { DEFAULT_CATEGORIES } from "../categories/defaultCategories";
import { RawLegacyDoc } from "./legacyDocs";

export interface CategoryIndexEntry {
  userId: string;
  name: string;
  type: "Ingreso" | "Gasto";
}

// Índice de las categorías reales (colección legado `categories`) por id,
// para resolver las referencias que `transactions.category` y
// `payments.categories[]` traen. Solo indexa documentos con forma válida
// (userId/name/type); un documento malformado se reporta aparte como
// huérfano/needsReview, no como una entrada de índice.
export type CategoryIndex = Map<string, CategoryIndexEntry>;

export const buildCategoryIndex = (categoryDocs: RawLegacyDoc[]): CategoryIndex => {
  const index: CategoryIndex = new Map();
  for (const doc of categoryDocs) {
    const { userId, name, type } = doc.data;
    if (
      typeof userId === "string" &&
      userId.length > 0 &&
      typeof name === "string" &&
      name.length > 0 &&
      (type === "Ingreso" || type === "Gasto")
    ) {
      index.set(doc.id, { userId, name, type });
    }
  }
  return index;
};

const DEFAULT_CATEGORY_IDS = new Set(
  DEFAULT_CATEGORIES.map((category) => category.id)
);

export type CategoryResolution =
  | { resolved: true; via: "real" | "default" }
  | { resolved: false; reason: string };

// Simula, sin escribir nada, lo que S-05.2 hará de verdad: resolver el id
// de categoría de una transacción/pago contra la categoría real del mismo
// usuario, o contra el catálogo de categorías por defecto (id sintético
// "default-Tipo-Nombre", ver features/categories/defaultCategories.ts) que
// S-05.2 materializará. Solo se marca "sin resolver" cuando el id no es
// ninguna de las dos cosas — no cuando el default aún no tiene un
// documento real, porque S-05.2 lo crea entonces.
export const resolveCategoryReference = (
  categoryId: string | undefined | null,
  ownerUserId: string,
  index: CategoryIndex
): CategoryResolution => {
  if (!categoryId) {
    return { resolved: false, reason: "sin id de categoría" };
  }

  const real = index.get(categoryId);
  if (real) {
    return real.userId === ownerUserId
      ? { resolved: true, via: "real" }
      : {
          resolved: false,
          reason: `la categoría "${categoryId}" pertenece a otro usuario`,
        };
  }

  if (DEFAULT_CATEGORY_IDS.has(categoryId)) {
    return { resolved: true, via: "default" };
  }

  return {
    resolved: false,
    reason: `id de categoría desconocido: "${categoryId}"`,
  };
};
