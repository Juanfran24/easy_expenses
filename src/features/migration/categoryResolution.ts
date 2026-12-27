import { CurrencyCode } from "../../domain/money";
import { SpaceCategoryType } from "../../models/SpaceCategory";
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

// Categoría v2 ya persistida (S-05.2) que una migración necesita para
// resolver una referencia de categoría legado a un `categoryId` real. Forma
// mínima: solo lo que la resolución necesita, no `SpaceCategory` completo
// (nada aquí necesita `icon`/`color`/`archivedAt`).
export interface V2CategoryIndexEntry {
  id: string;
  legacyId?: string;
  name: string;
  type: SpaceCategoryType;
}

// Contexto por dueño (moneda y zona horaria del espacio + categorías v2 ya
// migradas) que toda migración v1→v2 que dependa de categorías reales
// necesita. Compartido entre transactionMigrationPlan.ts (S-05.3) y
// billMigrationPlan.ts (S-06.2, ADR-0011) — ambas resuelven una referencia
// de categoría legado contra el mismo índice v2, con el mismo criterio.
// `spaceTimezone` solo lo consume billMigrationPlan.ts (Bill.timezone);
// transacciones no tiene ese campo pero recibirlo igual no cuesta nada
// (viene del mismo documento `spaces/{spaceId}` ya leído para
// `spaceBaseCurrency`).
export interface OwnerMigrationContext {
  spaceBaseCurrency: CurrencyCode;
  spaceTimezone: string;
  categories: V2CategoryIndexEntry[];
}

// ownerUserId -> contexto de SU espacio personal. Solo contiene una entrada
// para usuarios que YA TIENEN espacio (PR-04); un usuario ausente de este
// mapa se reporta como `missingSpace` y ninguno de sus documentos legado se
// intenta resolver.
export type OwnerMigrationContextByOwner = Map<string, OwnerMigrationContext>;

const mapLegacyCategoryType = (type: unknown): SpaceCategoryType | undefined =>
  type === "Ingreso" ? "income" : type === "Gasto" ? "expense" : undefined;

const findDefaultCategory = (id: string) =>
  DEFAULT_CATEGORIES.find((category) => category.id === id);

// Resuelve una referencia de categoría legado (`Transaction.category` o
// `Payment.categories[0]`) contra las categorías v2 YA MIGRADAS del espacio
// del usuario (S-05.2). No basta con `resolveCategoryReference` (que solo
// dice "es una categoría real de este usuario" o "es un id default-
// conocido"): S-05.2 solo materializó una categoría v2 con `legacyId` = id
// sintético cuando el usuario no tenía ya una categoría real con el mismo
// nombre+tipo — si sí la tenía, esa real es la que existe en v2 (con su
// propio `legacyId` real), y hay que encontrarla por nombre+tipo, mismo
// criterio que `categoryMigrationPlan.ts` usó para decidir no duplicarla.
// Movida aquí en S-06.2 (ADR-0011; antes vivía solo en
// transactionMigrationPlan.ts, S-05.3): billMigrationPlan.ts necesita
// exactamente el mismo algoritmo para `Payment.categories[0]`, y duplicar
// 40 líneas de resolución con riesgo de que diverjan en un fix futuro no
// vale la pena.
export const resolveV2CategoryId = (
  legacyCategoryId: string | undefined,
  ownerUserId: string,
  legacyCategoryIndex: CategoryIndex,
  v2Categories: V2CategoryIndexEntry[]
): { resolved: true; categoryId: string } | { resolved: false; reason: string } => {
  const resolution = resolveCategoryReference(legacyCategoryId, ownerUserId, legacyCategoryIndex);
  if (!resolution.resolved) {
    return { resolved: false, reason: resolution.reason };
  }

  if (resolution.via === "real") {
    const match = v2Categories.find((category) => category.legacyId === legacyCategoryId);
    return match
      ? { resolved: true, categoryId: match.id }
      : {
          resolved: false,
          reason: `categoría real "${legacyCategoryId}" del usuario aún no está migrada a v2`,
        };
  }

  // via "default"
  const definition = findDefaultCategory(legacyCategoryId as string);
  const definitionType = definition ? mapLegacyCategoryType(definition.type) : undefined;
  if (!definition || !definitionType) {
    return {
      resolved: false,
      reason: `catálogo de categorías por defecto sin "${legacyCategoryId}"`,
    };
  }

  const nameTypeMatch = v2Categories.find(
    (category) =>
      category.type === definitionType &&
      category.name.trim().toLowerCase() === definition.name.trim().toLowerCase()
  );
  if (nameTypeMatch) return { resolved: true, categoryId: nameTypeMatch.id };

  const syntheticMatch = v2Categories.find((category) => category.legacyId === legacyCategoryId);
  if (syntheticMatch) return { resolved: true, categoryId: syntheticMatch.id };

  return {
    resolved: false,
    reason: `categoría por defecto "${legacyCategoryId}" aún no está migrada a v2`,
  };
};
