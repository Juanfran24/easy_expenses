import { useQuery } from "@tanstack/react-query";
import type { User } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { ZodError } from "zod";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { logSkippedDocument } from "../../../data/firebase/documentAccess";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  getSpace,
  getSpaceRefFromServer,
  listUserSpaceRefs,
} from "../../../data/firebase/repositories/spacesRepository";
import { Space, SpaceRole } from "../../../models/Space";
import { clearHouseholdBillReminders } from "../../notifications/householdBillReminders";

export interface UserSpace {
  space: Space;
  role: SpaceRole;
}

// Un índice obsoleto de Firestore no debe reabrir un Hogar que el servidor
// acaba de confirmar que el usuario abandonó.
const departedHouseholds = new WeakMap<User, Set<string>>();
const confirmedRoles = new WeakMap<User, Map<string, SpaceRole>>();

export function rememberHouseholdExit(user: User, spaceId: string) {
  const departed = departedHouseholds.get(user) ?? new Set<string>();
  departed.add(spaceId);
  departedHouseholds.set(user, departed);
  confirmedRoles.get(user)?.delete(spaceId);
  void clearHouseholdBillReminders({ uid: user.uid, spaceId }).catch((error) => {
    console.error("No se pudieron limpiar los recordatorios de Hogar:", error);
  });
}

export function rememberHouseholdRejoin(user: User, spaceId: string) {
  departedHouseholds.get(user)?.delete(spaceId);
}

export function rememberHouseholdRole(user: User, spaceId: string, role: SpaceRole) {
  const roles = confirmedRoles.get(user) ?? new Map<string, SpaceRole>();
  roles.set(spaceId, role);
  confirmedRoles.set(user, roles);
}

export const listUserSpaces = async (
  uid: string,
  source?: "server",
  excludedSpaces?: ReadonlySet<string>
): Promise<UserSpace[]> => {
  const refs = await listUserSpaceRefs(uid);
  const resolved = await Promise.all(
    refs.filter((ref) => !excludedSpaces?.has(ref.spaceId)).map(async ({ role, spaceId }) => {
      try {
        return { role, space: await (source ? getSpace(spaceId, source) : getSpace(spaceId)) };
      } catch (error) {
        if (error instanceof ZodError) {
          logSkippedDocument(`spaces/${spaceId}`, error);
          return null;
        }
        if (error instanceof FirebaseError && error.code === "permission-denied"
            && await getSpaceRefFromServer(uid, spaceId) === null) return null;
        throw error;
      }
    })
  );
  return resolved.filter((entry): entry is UserSpace => entry !== null);
};

// Lista los espacios del usuario resolviendo el índice denormalizado
// (`spaceRefs`) contra el documento completo de cada espacio. En S-04.3 esto
// siempre resuelve a un único espacio personal; el mismo hook sirve sin
// cambios cuando PR-11 permita pertenecer a varios.
export const useUserSpaces = () => {
  const { user, workspaceStatus } = useAuth();
  const uid = user?.uid;
  // Hay avisos montados antes de crear el espacio Personal: leer entonces dejaría
  // guardada una lista vacía y una cuenta nueva no podría entrar.
  const isPreparing = workspaceStatus === "loading" || workspaceStatus === "error";

  return useQuery({
    queryKey: queryKeys.spaces(uid ?? "anonymous"),
    queryFn: async () => {
      const entries = await listUserSpaces(uid as string, undefined, user ? departedHouseholds.get(user) : undefined);
      const departed = user && departedHouseholds.get(user);
      const roles = user && confirmedRoles.get(user);
      return entries.filter(({ space }) => !departed?.has(space.id))
        .map(({ role, space }) => ({ space, role: roles?.get(space.id) ?? role }));
    },
    enabled: !!uid && !isPreparing,
  });
};
