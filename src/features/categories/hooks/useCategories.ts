import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { listCategories } from "../../../data/firebase/repositories/categoriesRepository";
import { mergeWithDefaultCategories } from "../defaultCategories";

// Primer módulo migrado end-to-end al patrón de S-04.2: la pantalla ya no
// importa `database` ni el store de Zustand para esto — solo este hook.
// `enabled: !!uid` evita disparar la consulta antes de resolver sesión;
// `isLoading`/`isError`/`error`/`refetch` quedan explícitos por diseño de
// React Query, sin reimplementarlos a mano como hacía Zustand.
export const useCategories = () => {
  const { user } = useAuth();
  const uid = user?.uid;

  return useQuery({
    queryKey: queryKeys.categories(uid ?? "anonymous"),
    queryFn: async () => {
      const userCategories = await listCategories(uid as string);
      return mergeWithDefaultCategories(userCategories);
    },
    enabled: !!uid,
  });
};
