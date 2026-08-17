import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { FilterChip } from "@/src/components/FilterChip";
import { useDataVersion } from "@/src/features/migration/hooks/useDataVersion";
import PaymentsV1 from "./index";
import BillsListV2 from "./BillsListV2";
import BudgetsList from "./BudgetsList";

type PlanSegment = "bills" | "budgets";

// S-08.3+U-08.1: no existe ningún sistema de feature flags dinámico en este
// proyecto. Esta lista estática es el mecanismo de "solo mostrar segmentos
// disponibles por feature flag" del anexo: crecerá cuando una sesión futura
// construya Metas (PR-10), no antes. v1 no gana segmentos: Budget es v2.
const SEGMENTS: { key: PlanSegment; label: string }[] = [
  { key: "bills", label: "Obligaciones" },
  { key: "budgets", label: "Presupuestos" },
];

const PaymentsGate = () => {
  const { dataVersion } = useDataVersion();
  const [segment, setSegment] = useState<PlanSegment>("bills");

  if (dataVersion !== "v2") return <PaymentsV1 />;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexDirection: "row", gap: 8, padding: 16 }}
      >
        {SEGMENTS.map((option) => (
          <FilterChip
            key={option.key}
            label={option.label}
            selected={segment === option.key}
            onPress={() => setSegment(option.key)}
          />
        ))}
      </ScrollView>
      {segment === "bills" ? <BillsListV2 /> : <BudgetsList />}
    </View>
  );
};

export default PaymentsGate;
