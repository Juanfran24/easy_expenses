import React from "react";
import { useDataVersion } from "@/src/features/migration/hooks/useDataVersion";
import TransactionsV1 from "./index";
import TransactionsListV2 from "./TransactionsListV2";

// S-05.8a (plan §12.3 paso 8: "cambiar la lectura principal a v2"): único
// punto donde la pestaña de Transacciones decide v1 o v2, a partir del
// CutoverFlag del uid actual (useDataVersion). Sin flag activado (el 100%
// de usuarios reales hoy, ver ADR-0010) sigue mostrando v1 sin ningún
// cambio de comportamiento — activar v2 para un usuario real es trabajo de
// S-05.8b (Admin SDK, un uid a la vez), nunca de este componente. Registrado
// en bottomTab/index.tsx en vez de TransactionsV1 directo.
const TransactionsGate = () => {
  const { dataVersion } = useDataVersion();
  return dataVersion === "v2" ? <TransactionsListV2 /> : <TransactionsV1 />;
};

export default TransactionsGate;
