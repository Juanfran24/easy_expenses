import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { getCutoverFlag } from "../../../data/firebase/repositories/cutoverFlagsRepository";
import { resolveDataVersion, DataVersion } from "../dataVersion";

export interface UseDataVersionResult {
  dataVersion: DataVersion;
  isLoading: boolean;
}

// S-05.8a: único punto donde la app decide "v1 o v2" (plan §12.3 pasos
// 6/8). Sin uid (sesión no lista todavía) o mientras la query está en vuelo,
// `resolveDataVersion(undefined)` ya resuelve "v1" — el default seguro,
// nunca "v2" mientras no se confirme un flag real. Ningún consumidor debe
// leer `cutoverFlags` directo; todos pasan por aquí.
export const useDataVersion = (): UseDataVersionResult => {
  const { user } = useAuth();
  const uid = user?.uid;

  const { data: flag, isLoading } = useQuery({
    queryKey: queryKeys.cutoverFlag(uid ?? "no-uid"),
    queryFn: () => getCutoverFlag(uid as string),
    enabled: !!uid,
  });

  return { dataVersion: resolveDataVersion(flag), isLoading };
};
