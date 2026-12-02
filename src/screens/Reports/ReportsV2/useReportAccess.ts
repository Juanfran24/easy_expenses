import { hashKey, notifyManager, useQueryClient } from "@tanstack/react-query";
import type { User } from "firebase/auth";
import { useLayoutEffect, useMemo, useReducer, useRef } from "react";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { listBudgets } from "@/src/data/firebase/repositories/budgetsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import { listUserSpaces } from "@/src/features/spaces/hooks/useUserSpaces";

export function accessDenied(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  return typeof error.code === "string" && /(?:^|\/)(permission-denied|unauthenticated)$/.test(error.code);
}

// AuthProvider keeps the Firebase User for the signed-in session. Remember
// denials across tab remounts without retaining report data or old sessions.
const refused = new WeakMap<User, Map<string, symbol>>();

export function useReportAccess(user: User | null, spaceId: string | null, denied: boolean) {
  const client = useQueryClient();
  const [, update] = useReducer((version: number) => version + 1, 0);
  const scope = useMemo(() => user && spaceId ? {
    user,
    spaceId,
    keys: {
      spaces: queryKeys.spaces(user.uid),
      transactions: queryKeys.transactions(spaceId),
      budgets: queryKeys.budgets(spaceId),
      categories: queryKeys.spaceCategories(spaceId),
    },
  } : null, [user, spaceId]);
  const mountedScope = useRef<typeof scope>(null);

  useLayoutEffect(() => {
    if (!scope) return;
    mountedScope.current = scope;
    const cache = client.getQueryCache();
    const hashes = new Set(Object.values(scope.keys).map(hashKey));
    const unsubscribe = cache.subscribe((event) => {
      if (event.type !== "updated" || !hashes.has(event.query.queryHash)) return;
      const { action } = event;
      if ((action.type === "error" || action.type === "failed") && accessDenied(action.error)) {
        refuse(scope.user, scope.spaceId);
      }
    });
    return () => {
      mountedScope.current = null;
      unsubscribe();
    };
  }, [client, scope]);

  useLayoutEffect(() => {
    if (scope && denied) refuse(scope.user, scope.spaceId);
  }, [scope, denied]);

  const blocked = denied || !!(scope && refused.get(scope.user)?.has(scope.spaceId));

  async function confirmFromServer() {
    if (!scope || mountedScope.current !== scope) return;
    const { user, spaceId, keys } = scope;
    const refusals = refused.get(user);
    if (!refusals) return;
    const denial = refusals.get(spaceId);
    if (!denial) return;

    try {
      // The space document's read rule checks authoritative membership.
      const spaces = await listUserSpaces(user.uid, "server");
      if (!spaces.some(({ space }) => space.id === spaceId)) return;
      const [transactions, budgets, categories] = await Promise.all([
        listTransactions(spaceId, undefined, "server"),
        listBudgets(spaceId, "server"),
        listSpaceCategories(spaceId, "server"),
      ]);
      if (mountedScope.current !== scope || refusals.get(spaceId) !== denial) return;

      // Stop an older cache-capable fetch from replacing the verified bundle.
      await Promise.all(Object.values(keys).map((queryKey) => client.cancelQueries({ queryKey, exact: true })));
      if (mountedScope.current !== scope || refusals.get(spaceId) !== denial) return;

      notifyManager.batch(() => {
        client.setQueryData(keys.spaces, spaces);
        client.setQueryData(keys.transactions, transactions);
        client.setQueryData(keys.budgets, budgets);
        client.setQueryData(keys.categories, categories);
        refusals.delete(spaceId);
      });
      update();
    } catch {
      // Offline, revoked or incomplete: keep the same blocked screen.
    }
  }

  return { blocked, confirmFromServer };
}

function refuse(user: User, spaceId: string) {
  let spaces = refused.get(user);
  if (!spaces) {
    spaces = new Map();
    refused.set(user, spaces);
  }
  spaces.set(spaceId, Symbol());
}
