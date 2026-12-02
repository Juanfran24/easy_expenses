import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import {
  getSpace,
  listUserSpaceRefs,
} from "../../../data/firebase/repositories/spacesRepository";
import { Space, SpaceRole } from "../../../models/Space";

export interface UserSpace {
  space: Space;
  role: SpaceRole;
}

export const listUserSpaces = async (uid: string, source?: "server"): Promise<UserSpace[]> => {
  const refs = await (source ? listUserSpaceRefs(uid, source) : listUserSpaceRefs(uid));
  return Promise.all(refs.map(async (ref) => ({
    role: ref.role,
    space: await (source ? getSpace(ref.spaceId, source) : getSpace(ref.spaceId)),
  })));
};

// Lista los espacios del usuario resolviendo el índice denormalizado
// (`spaceRefs`) contra el documento completo de cada espacio. En S-04.3 esto
// siempre resuelve a un único espacio personal; el mismo hook sirve sin
// cambios cuando PR-11 permita pertenecer a varios.
export const useUserSpaces = () => {
  const { user } = useAuth();
  const uid = user?.uid;

  return useQuery({
    queryKey: queryKeys.spaces(uid ?? "anonymous"),
    queryFn: () => listUserSpaces(uid as string),
    enabled: !!uid,
  });
};
