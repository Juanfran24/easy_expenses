import { SpaceCategory, SpaceCategoryType } from "../../models/SpaceCategory";

// Mismo patrón que features/accounts/accountHelpers.ts y
// utils#isCategoryArchived/selectableCategories (v1), aplicado a la
// categoría v2.
export const isSpaceCategoryArchived = (category: SpaceCategory): boolean =>
  !!category.archivedAt;

// Plan §9.1: "una cuenta o categoría archivada se puede leer en históricos,
// pero no seleccionar en registros nuevos". `keepIds` conserva en la lista
// una categoría ya archivada si el registro que se está editando la tiene
// asignada, para que el campo no quede en blanco.
export const selectableSpaceCategories = (
  categories: SpaceCategory[],
  type: SpaceCategoryType,
  keepIds: string[] = []
): SpaceCategory[] =>
  categories.filter(
    (category) =>
      category.type === type &&
      (!isSpaceCategoryArchived(category) || keepIds.includes(category.id))
  );
