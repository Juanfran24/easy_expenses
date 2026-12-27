import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  createCategory,
  NewCategoryInput,
} from "../../../data/firebase/repositories/categoriesRepository";

export const useCreateCategory = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid;

  return useMutation({
    mutationFn: (input: NewCategoryInput) => {
      if (!uid) throw new Error("Usuario no autenticado");
      return createCategory(uid, input);
    },
    onSuccess: () => {
      if (uid) {
        queryClient.invalidateQueries({ queryKey: queryKeys.categories(uid) });
      }
    },
  });
};
