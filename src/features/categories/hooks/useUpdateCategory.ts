import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  CategoryUpdateInput,
  updateCategory,
} from "../../../data/firebase/repositories/categoriesRepository";

interface UpdateCategoryVariables {
  categoryId: string;
  patch: CategoryUpdateInput;
}

export const useUpdateCategory = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid;

  return useMutation({
    mutationFn: ({ categoryId, patch }: UpdateCategoryVariables) =>
      updateCategory(categoryId, patch),
    onSuccess: () => {
      if (uid) {
        queryClient.invalidateQueries({ queryKey: queryKeys.categories(uid) });
      }
    },
  });
};
