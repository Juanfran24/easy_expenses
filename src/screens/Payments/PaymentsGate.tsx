import React from "react";
import { useDataVersion } from "@/src/features/migration/hooks/useDataVersion";
import PaymentsV1 from "./index";
import BillsListV2 from "./BillsListV2";

// S-06.3 (mismo patrón que TransactionsGate.tsx, S-05.8a): único punto donde
// el tab de Obligaciones decide v1 o v2, a partir del CutoverFlag del uid
// actual (useDataVersion). Sin flag activado (el caso normal hoy: los
// `Payment` legado de PR-06/S-06.2 solo se construyeron y probaron contra el
// emulador, nunca se migraron datos reales) sigue mostrando v1 sin ningún
// cambio de comportamiento.
const PaymentsGate = () => {
  const { dataVersion } = useDataVersion();
  return dataVersion === "v2" ? <BillsListV2 /> : <PaymentsV1 />;
};

export default PaymentsGate;
