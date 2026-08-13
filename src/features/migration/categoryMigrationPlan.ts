import { DEFAULT_CATEGORIES } from "../categories/defaultCategories";
import { SpaceCategoryType } from "../../models/SpaceCategory";
import { buildCategoryIndex, resolveCategoryReference } from "./categoryResolution";
import { LegacyDataset } from "./legacyDocs";

// Candidato a materializarse como `spaces/{spaceId}/categories/{id}` real.
// `legacyId` es el id de la categoría v1 real que se migra 1:1, o el id
// sintético "default-Tipo-Nombre" cuando se materializa desde el catálogo
// de defaults porque algún documento legado lo referencia y el usuario no
// tiene ya una categoría real con ese nombre+tipo.
export interface CategoryMigrationCandidate {
  ownerUserId: string;
  legacyId: string;
  source: "real" | "default";
  name: string;
  type: SpaceCategoryType;
  icon: string;
  color: string;
}

export type CategoryMigrationIssueKind = "orphan" | "unresolvedCategory" | "needsReview";

export interface CategoryMigrationIssue {
  ownerUserId?: string;
  legacyId: string;
  kind: CategoryMigrationIssueKind;
  detail: string;
}

export interface CategoryMigrationPlan {
  candidates: CategoryMigrationCandidate[];
  issues: CategoryMigrationIssue[];
}

const mapLegacyType = (type: unknown): SpaceCategoryType | undefined =>
  type === "Ingreso" ? "income" : type === "Gasto" ? "expense" : undefined;

const findDefaultCategory = (id: string) =>
  DEFAULT_CATEGORIES.find((category) => category.id === id);

// Plan §12.2: "categorías por defecto con id sintético → categorías
// persistidas: resolver por nombre + tipo y guardar ids reales", más el
// pendiente heredado de la Sesión 2.2 (transacciones/pagos que quedaron
// apuntando a un id "default-*"). Esta función solo CALCULA el plan — no
// toca Firestore ni decide crear nada; eso es scripts/migration (Admin
// SDK). Deliberadamente aditivo: nunca propone editar un documento
// `transactions`/`payments` existente, solo qué categorías v2 hacen falta
// para que esas referencias tengan un id real al que apuntar más adelante
// (decisión consultada con el usuario, ver ADR-0008).
export const buildCategoryMigrationPlan = (dataset: LegacyDataset): CategoryMigrationPlan => {
  const candidates: CategoryMigrationCandidate[] = [];
  const issues: CategoryMigrationIssue[] = [];
  const candidateKeys = new Set<string>();

  const addCandidate = (candidate: CategoryMigrationCandidate) => {
    const key = `${candidate.ownerUserId}|${candidate.legacyId}`;
    if (candidateKeys.has(key)) return;
    candidateKeys.add(key);
    candidates.push(candidate);
  };

  // ---- categorías reales: se migran 1:1, preservando duplicados --------
  const categoryIndex = buildCategoryIndex(dataset.categories);
  const seenRealNameType = new Map<string, string>();

  for (const doc of dataset.categories) {
    const { userId, name, icon, color, type } = doc.data as Record<string, unknown>;

    if (typeof userId !== "string" || userId.length === 0) {
      issues.push({
        legacyId: doc.id,
        kind: "orphan",
        detail: "categoría sin userId, no se puede asignar a ningún espacio",
      });
      continue;
    }

    const mappedType = mapLegacyType(type);
    if (
      typeof name !== "string" ||
      name.length === 0 ||
      typeof icon !== "string" ||
      icon.length === 0 ||
      typeof color !== "string" ||
      color.length === 0 ||
      !mappedType
    ) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "needsReview",
        detail: "categoría con forma inválida (falta name/icon/color/type), no se migra automáticamente",
      });
      continue;
    }

    addCandidate({
      ownerUserId: userId,
      legacyId: doc.id,
      source: "real",
      name,
      type: mappedType,
      icon,
      color,
    });

    const nameTypeKey = `${userId}|${name.trim().toLowerCase()}|${mappedType}`;
    const firstId = seenRealNameType.get(nameTypeKey);
    if (firstId && firstId !== doc.id) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "needsReview",
        detail: `nombre duplicado con la categoría real ${firstId} (mismo usuario y tipo); ambas se migran, revisar si deben fusionarse`,
      });
    } else {
      seenRealNameType.set(nameTypeKey, doc.id);
    }
  }

  // ---- referencias default-* realmente en uso ---------------------------
  const unresolvedSeen = new Set<string>();

  const considerReference = (userId: string | undefined, categoryId: unknown) => {
    if (!userId || typeof categoryId !== "string" || categoryId.length === 0) return;

    const resolution = resolveCategoryReference(categoryId, userId, categoryIndex);
    if (resolution.resolved) {
      if (resolution.via === "default") {
        const definition = findDefaultCategory(categoryId);
        const definitionType = definition ? mapLegacyType(definition.type) : undefined;
        if (definition && definitionType) {
          // Si el usuario ya tiene una categoría real con el mismo
          // nombre+tipo, esa gana (mismo criterio que
          // `mergeWithDefaultCategories` en cliente): no se materializa un
          // duplicado del catálogo de defaults.
          const nameTypeKey = `${userId}|${definition.name.trim().toLowerCase()}|${definitionType}`;
          if (!seenRealNameType.has(nameTypeKey)) {
            addCandidate({
              ownerUserId: userId,
              legacyId: categoryId,
              source: "default",
              name: definition.name,
              type: definitionType,
              icon: definition.icon,
              color: definition.color,
            });
          }
        }
      }
      return;
    }

    const key = `${userId}|${categoryId}`;
    if (unresolvedSeen.has(key)) return;
    unresolvedSeen.add(key);
    issues.push({
      ownerUserId: userId,
      legacyId: categoryId,
      kind: "unresolvedCategory",
      detail: resolution.reason,
    });
  };

  for (const doc of dataset.transactions) {
    const userId = typeof doc.data.userId === "string" ? doc.data.userId : undefined;
    considerReference(userId, doc.data.category);
  }

  for (const doc of dataset.payments) {
    const userId = typeof doc.data.userId === "string" ? doc.data.userId : undefined;
    const categories = Array.isArray(doc.data.categories) ? doc.data.categories : [];
    for (const categoryId of categories) {
      considerReference(userId, categoryId);
    }
  }

  return { candidates, issues };
};
