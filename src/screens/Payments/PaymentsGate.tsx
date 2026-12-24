import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { LinearGradient } from "expo-linear-gradient";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import Typography from "@/src/components/Typography";
import { useActiveSpace } from "@/src/features/spaces";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import BillsListV2 from "./BillsListV2";
import BudgetsList from "./BudgetsList";
import GoalsList from "./GoalsList";
import type { PlanSection } from "./PlanAddButton";

const sectionTabs: readonly { value: PlanSection; label: string }[] = [
  { value: "bills", label: "Pagos" },
  { value: "budgets", label: "Presupuestos" },
  { value: "goals", label: "Metas" },
];

export default function PlanWorkspace() {
  const route = useRoute<RouteProp<BottomTabParamList, "Plan">>();
  const tabs =
    useNavigation<BottomTabNavigationProp<BottomTabParamList, "Plan">>();
  const { activeSpace } = useActiveSpace();
  const canCreate = !!activeSpace && activeSpace.role !== "viewer";
  const routeSection = route.params?.section;
  // The tab stays mounted while the app is open, so this also remembers the last section.
  const [section, setSection] = useState<PlanSection>(routeSection ?? "bills");
  const incoming = route.params?.budgetPreview;
  const [entry, setEntry] = useState<{ month?: typeof incoming; id: number }>({ id: 0 });
  useEffect(() => {
    if (routeSection === "budgets" && incoming) {
      setEntry((last) => ({ month: incoming, id: last.id + 1 }));
      tabs.setParams({ budgetPreview: undefined });
    }
  }, [incoming, routeSection, tabs]);

  useFocusEffect(
    useCallback(() => {
      if (routeSection) setSection(routeSection);
    }, [routeSection]),
  );

  const selectSection = (kind: PlanSection) => {
    setSection(kind);
    setEntry({ id: 0 });
    if (routeSection) tabs.setParams({ section: undefined, budgetPreview: undefined });
  };

  return (
    <SpaceScreen
      style={styles.background}
      background={
        <LinearGradient
          colors={immersiveGradient}
          locations={[0, 0.43, 0.82]}
          style={StyleSheet.absoluteFill}
        />
      }
    >
      <Typography.TitleLarge accessibilityRole="header" styles={styles.title}>Plan</Typography.TitleLarge>
      <SegmentedTabs label="Secciones de Plan" options={sectionTabs} value={section} onChange={selectSection} />
      {section === "bills" ? (
        <BillsListV2 canCreate={canCreate} />
      ) : section === "budgets" ? (
        <BudgetsList key={entry.id} canCreate={canCreate} initialMonth={entry.month} />
      ) : (
        <GoalsList canCreate={canCreate} />
      )}
    </SpaceScreen>
  );
}

const styles = StyleSheet.create({
  background: { backgroundColor: darkTheme.colors.surfaceBase },
  title: { marginBottom: spacing[12] },
});
