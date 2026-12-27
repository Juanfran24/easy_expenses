import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { onLateWrite } from "@/src/data/firebase/documentAccess";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { createSpaceCategory, updateSpaceCategory, type NewSpaceCategory, type SpaceCategoryChange } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { useActiveSpace } from "@/src/features/spaces";
import type { SpaceCategory } from "@/src/models/SpaceCategory";
import { useStore } from "@/src/store";

type SaveCategory = { spaceId: string } & (
  | { kind: "create"; input: NewSpaceCategory }
  | { kind: "update"; categoryId: string; change: SpaceCategoryChange }
);

export function useSaveSpaceCategory() {
  const { user } = useAuth();
  const { activeSpace } = useActiveSpace();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (operation: SaveCategory) => {
      const { spaceId } = operation;
      if (!user?.uid || activeSpace?.space.id !== spaceId || useStore.getState().activeSpaceId !== spaceId || activeSpace.role === "viewer") {
        throw new Error("No puedes gestionar categorías en este espacio.");
      }
      return operation.kind === "create"
        ? { created: await createSpaceCategory(spaceId, user.uid, operation.input) }
        : { patch: await updateSpaceCategory(spaceId, operation.categoryId, operation.change) };
    },
    onSuccess: async (result, operation) => {
      const queryKey = queryKeys.spaceCategories(operation.spaceId);
      // No repoblar el caché de una sesión anterior ni escribir en el nuevo espacio.
      if (useStore.getState().activeSpaceId !== operation.spaceId) return;
      await client.cancelQueries({ queryKey, exact: true });
      if (useStore.getState().activeSpaceId !== operation.spaceId) return;
      client.setQueryData<SpaceCategory[]>(queryKey, (existing) => {
        if (!existing) return existing;
        const { created, patch } = result;
        const updated = operation.kind === "create" && created
          ? [...existing.filter((item) => item.id !== created.id), created]
          : operation.kind === "update" && patch
            ? existing.map((item) => item.id === operation.categoryId ? { ...item, ...patch } : item)
            : existing;
        return updated.sort((a, b) => a.name.localeCompare(b.name, "es"));
      });
      void client.invalidateQueries({ queryKey, exact: true });
    },
    onError: (error, { spaceId }) => onLateWrite(error, () => {
      void client.invalidateQueries({ queryKey: queryKeys.spaceCategories(spaceId), exact: true });
    }),
  });
}
