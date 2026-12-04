import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "firebase/auth";
import { auth } from "@/src/database";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import {
  getSpaceRefFromServer, observeSpaceMembership, readSpaceMembershipFromServer,
} from "@/src/data/firebase/repositories/spacesRepository";
import type { SpaceRole } from "@/src/models/Space";
import { useStore } from "@/src/store";
import { rememberHouseholdExit, rememberHouseholdRole, useUserSpaces, type UserSpace } from "./useUserSpaces";

export function useActiveHouseholdAccess(user: User) {
  const client = useQueryClient();
  const { data: spaces } = useUserSpaces();
  const activeId = useStore((state) => state.activeSpaceId);
  const spacesResolved = spaces !== undefined;
  const [denied, setDenied] = useState<ReadonlySet<string>>(() => new Set());
  const [navigationRevision, setNavigationRevision] = useState(0);
  const blocked = activeId !== null && denied.has(activeId);

  const isCurrent = useCallback((spaceId: string) =>
    auth.currentUser === user && useStore.getState().activeSpaceId === spaceId, [user]);

  const publishRole = useCallback((spaceId: string, role: SpaceRole) => {
    rememberHouseholdRole(user, spaceId, role);
    client.setQueryData<UserSpace[]>(queryKeys.spaces(user.uid), (entries) =>
      entries?.map((entry) => entry.space.id === spaceId ? { ...entry, role } : entry));
  }, [client, user]);

  const reconcile = useCallback(async (spaceId: string) => {
    try {
      const ref = await getSpaceRefFromServer(user.uid, spaceId);
      if (!isCurrent(spaceId)) return;
      if (ref) {
        const role = await readSpaceMembershipFromServer(user.uid, spaceId);
        if (!isCurrent(spaceId) || ref.role !== role) return;
        publishRole(spaceId, role);
      } else {
        const listKey = queryKeys.spaces(user.uid);
        const scope = ["space", spaceId];
        await Promise.all([
          client.cancelQueries({ queryKey: listKey, exact: true }),
          client.cancelQueries({ queryKey: scope }),
        ]);
        if (!isCurrent(spaceId)) return;
        rememberHouseholdExit(user, spaceId);
        const entries = client.getQueryData<UserSpace[]>(listKey);
        useStore.getState().setActiveSpaceId(entries?.find(({ space }) => space.type === "personal")?.space.id ?? null);
        client.removeQueries({ queryKey: scope });
        client.setQueryData<UserSpace[]>(listKey, entries?.filter(({ space }) => space.id !== spaceId));
        void client.invalidateQueries({ queryKey: listKey, exact: true });
      }
      setDenied((ids) => new Set([...ids].filter((id) => id !== spaceId)));
    } catch {
      // Una respuesta local o la falta de red no aclaran una denegación.
    }
  }, [client, isCurrent, publishRole, user]);

  const retry = useCallback(async () => {
    if (activeId && blocked) await reconcile(activeId);
  }, [activeId, blocked, reconcile]);

  useEffect(() => {
    if (!blocked) return;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void retry();
    });
    return () => listener.remove();
  }, [blocked, retry]);

  useEffect(() => {
    if (!activeId || blocked || !spacesResolved) return;
    const entry = client.getQueryData<UserSpace[]>(queryKeys.spaces(user.uid))
      ?.find(({ space }) => space.id === activeId);
    if (entry?.space.type !== "household") return;
    // Mantener la escucha mientras el Hogar siga seleccionado aunque un
    // refresco del índice quite su entrada antes de la denegación.
    const householdId = activeId;
    let live = true;
    function deny() {
      if (!live || !isCurrent(householdId)) return;
      setDenied((ids) => new Set(ids).add(householdId));
      setNavigationRevision((revision) => revision + 1);
      void reconcile(householdId);
    }
    const unsubscribe = observeSpaceMembership(user.uid, householdId, (role) => {
      if (!live || !isCurrent(householdId)) return;
      if (role) publishRole(householdId, role);
      else deny();
    }, (error) => {
      if (error.code === "permission-denied") deny();
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, [activeId, blocked, client, isCurrent, publishRole, reconcile, spacesResolved, user]);

  return { blocked, navigationRevision, retry };
}
