import React from "react";
import { useDataVersion } from "@/src/features/migration/hooks/useDataVersion";
import HomeV1 from "./index";
import HomeV2 from "./HomeV2";

// S-09.2+U-09.1: mismo patrón que TransactionsGate (S-05.8a)/PaymentsGate
// (S-06.3). Sin CutoverFlag activado (el 100% de usuarios reales hoy, ver
// ADR-0010) sigue mostrando v1 sin ningún cambio de comportamiento — v2
// depende de `spaces/{spaceId}/accounts|transactions|budgets|bills|
// billOccurrences`, cuyas reglas de Firestore siguen sin desplegarse a
// producción (mismo riesgo documentado en S-05.8a/S-08.3).
const HomeGate = () => {
  const { dataVersion } = useDataVersion();
  return dataVersion === "v2" ? <HomeV2 /> : <HomeV1 />;
};

export default HomeGate;
