// `useSpaceCategories`/`spaceCategoryHelpers` (v2, S-05.5) deliberadamente
// NO se reexportan aquí: este barrel también carga `useCategories` (legado),
// que importa `categoriesRepository.ts` → `database` → AsyncStorage nativo
// real. Cualquier archivo que solo necesitara la parte v2 (como
// CreateTransactionV2) arrastraría esa cadena entera a sus pruebas a menos
// que mockeara un módulo con el que no tiene relación — se comprobó en la
// práctica: exportarlos desde aquí rompía `Transactions/index.test.tsx` (que
// solo usa `useCategories`) con un error real de AsyncStorage. Importar
// `./hooks/useSpaceCategories` y `./spaceCategoryHelpers` directo, sin pasar
// por este barrel.
export { useCategories } from "./hooks/useCategories";
export { useCreateCategory } from "./hooks/useCreateCategory";
export { useUpdateCategory } from "./hooks/useUpdateCategory";
export { DEFAULT_CATEGORIES, mergeWithDefaultCategories } from "./defaultCategories";
