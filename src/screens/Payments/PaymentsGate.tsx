import React, { useEffect, useState } from "react";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";
import { ScrollView, View } from "react-native";
import { FilterChip } from "@/src/components/FilterChip";
import colors from "@/src/constants/colors";
import { useDataVersion } from "@/src/features/migration/hooks/useDataVersion";
import PaymentsV1 from "./index";
import BillsListV2 from "./BillsListV2";
import BudgetsList from "./BudgetsList";
import GoalsList from "./GoalsList";

type PlanSegment = "bills" | "budgets" | "goals";

// S-10.3/U-10.3: la lista estática incluye las tres áreas del plan ya disponibles en v2.
const SEGMENTS: { key: PlanSegment; label: string }[] = [
  { key: "bills", label: "Obligaciones" },
  { key: "budgets", label: "Presupuestos" },
  { key: "goals", label: "Metas" },
];

const PaymentsGate = ({ route, navigation }: Partial<BottomTabScreenProps<BottomTabParamList, "Plan">>) => {
  const { dataVersion } = useDataVersion();
  const [segment, setSegment] = useState<PlanSegment>("bills");

  const section = route?.params?.section;
  const preview = route?.params?.budgetPreview;
  const [budgetEntry, setBudgetEntry] = useState<{ preview?: typeof preview; version: number }>({ version: 0 });
  useEffect(() => {
    if (section !== "budgets") return;
    setSegment("budgets");
    setBudgetEntry((last) => ({ preview, version: last.version + 1 }));
    navigation?.setParams({ section: undefined, budgetPreview: undefined });
  }, [section, preview, navigation]);

  if (dataVersion !== "v2") return <PaymentsV1 />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.backgrounds.base }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Sin esto, un ScrollView horizontal sin altura explícita puede
        // absorber una porción del flex vertical disponible en Android
        // (medido en vivo: 1053px en vez de los ~90px de una fila de
        // chips real) — flexGrow:0 fuerza que solo ocupe el alto de su
        // contenido, dejando el resto para BillsListV2/BudgetsList.
        style={{ flexGrow: 0 }}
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
      {segment === "bills" ? <BillsListV2 /> : segment === "budgets" ? <BudgetsList key={budgetEntry.version} initialMonth={budgetEntry.preview} /> : <GoalsList />}
    </View>
  );
};

export default PaymentsGate;
