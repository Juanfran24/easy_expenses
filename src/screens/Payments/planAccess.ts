import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useActiveSpace } from "@/src/features/spaces";
import type { SpaceRole } from "@/src/models/Space";
import { useStore } from "@/src/store";

export const canWritePlan = (role?: SpaceRole) => role === "owner" || role === "editor";

// Route params and drafts are scoped to the space in which this screen mounted.
// Returning to that space does not revive the old route; re-enter to load anew.
export function usePlanRouteSpace() {
  const { activeSpace, activeSpaceId } = useActiveSpace();
  const [origin] = useState(activeSpaceId);
  const [leftOrigin, setLeftOrigin] = useState(false);

  useLayoutEffect(() => useStore.subscribe(({ activeSpaceId: current }) => {
    if (current !== origin) setLeftOrigin(true);
  }), [origin]);

  return origin && !leftOrigin && activeSpaceId === origin && activeSpace?.space.id === origin
    ? activeSpace
    : null;
}

// An action takes a lease on the current UI permission. Check it again after
// each confirmation/await; unmount, role loss and space changes revoke it.
// This cannot cancel mutations already dispatched or replace backend rules.
export function usePlanWriteGuard(spaceId: string | null, allowed: boolean) {
  const currentGrant = useRef<object | null>(null);

  useLayoutEffect(() => {
    if (!spaceId || !allowed || useStore.getState().activeSpaceId !== spaceId) return;
    const grant = {};
    currentGrant.current = grant;
    const unsubscribe = useStore.subscribe(({ activeSpaceId }) => {
      if (activeSpaceId !== spaceId) currentGrant.current = null;
    });
    return () => {
      currentGrant.current = null;
      unsubscribe();
    };
  }, [spaceId, allowed]);

  return useCallback(() => {
    const grant = currentGrant.current;
    if (!grant || !allowed || useStore.getState().activeSpaceId !== spaceId) return null;
    return () => currentGrant.current === grant && useStore.getState().activeSpaceId === spaceId;
  }, [spaceId, allowed]);
}
