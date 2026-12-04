import React, { useCallback, useEffect, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { BottomSheet } from "@/src/components/BottomSheet";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import {
  planSectionOrder,
  planSections,
  type PlanSection,
} from "@/src/components/PlanningForm/sections";
import Typography from "@/src/components/Typography";
import { useActiveSpace } from "@/src/features/spaces";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";
import { Navigation } from "@/src/utils";
import BillsListV2 from "./BillsListV2";
import BudgetsList from "./BudgetsList";
import GoalsList from "./GoalsList";

const { colors } = darkTheme;
const sectionTabs = [
  { value: "bills", label: "Pagos" },
  { value: "budgets", label: "Presupuestos" },
  { value: "goals", label: "Metas" },
] as const;

export default function PlanWorkspace() {
  const route = useRoute<RouteProp<BottomTabParamList, "Plan">>();
  const tabs =
    useNavigation<BottomTabNavigationProp<BottomTabParamList, "Plan">>();
  const navigation = Navigation();
  const { activeSpace } = useActiveSpace();
  const canCreate = !!activeSpace && activeSpace.role !== "viewer";
  const canManageBills = canCreate && activeSpace?.space.type === "personal";
  const routeSection = route.params?.section;
  const [section, setSection] = useState<PlanSection | null>(
    routeSection ?? null,
  );
  const [creating, setCreating] = useState(false);
  const incoming = route.params?.budgetPreview;
  const [entry, setEntry] = useState<{ month?: typeof incoming; id: number }>({ id: 0 });
  useEffect(() => {
    if (routeSection === "budgets" && incoming) {
      setEntry((last) => ({ month: incoming, id: last.id + 1 }));
      tabs.setParams({ budgetPreview: undefined });
    }
  }, [incoming, routeSection, tabs]);

  const showOverview = useCallback(() => {
    setSection(null);
    setEntry({ id: 0 });
    if (routeSection) tabs.setParams({ section: undefined });
  }, [routeSection, tabs]);

  useFocusEffect(
    useCallback(() => {
      if (routeSection) setSection(routeSection);
    }, [routeSection]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!section) return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          showOverview();
          return true;
        },
      );
      return () => subscription.remove();
    }, [section, showOverview]),
  );

  const start = (kind: PlanSection) => {
    setCreating(false);
    if (canCreate && (kind !== "bills" || canManageBills)) {
      navigation.navigate(planSections[kind].route, undefined);
    }
  };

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
      {section ? (
        <>
          <ScreenBackHeader title="Mi plan" onBack={showOverview} backLabel="Volver a Mi plan" compact />
          <SegmentedTabs label="Secciones de Plan" options={sectionTabs} value={section} onChange={selectSection} />
          {section === "bills" ? (
            <BillsListV2 canCreate={canManageBills} />
          ) : section === "budgets" ? (
            <BudgetsList key={entry.id} canCreate={canCreate} initialMonth={entry.month} />
          ) : (
            <GoalsList canCreate={canCreate} />
          )}
        </>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.overview}
        >
          <View style={styles.hero}>
            <Typography.Display
              accessibilityRole="header"
              styles={styles.title}
            >
              Mi plan
            </Typography.Display>
            <Typography.BodyLarge styles={styles.subtitle}>
              Lo que viene por pagar, cuánto quieres gastar y para qué estás
              ahorrando.
            </Typography.BodyLarge>
            {canCreate ? (
              <Pressable
                onPress={() => setCreating(true)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.create,
                  pressed && styles.pressed,
                ]}
              >
                <MaterialIcons
                  name="add"
                  size={22}
                  color={colors.textInverse}
                  importantForAccessibility="no"
                />
                <Typography.LabelLarge styles={styles.createLabel}>
                  Añadir al plan
                </Typography.LabelLarge>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.directory}>
            <Typography.LabelMedium
              accessibilityRole="header"
              styles={styles.directoryLabel}
            >
              Tu planificación
            </Typography.LabelMedium>
            {planSectionOrder.map((kind) => {
              const item = planSections[kind];
              return (
                <Pressable
                  key={kind}
                  onPress={() => selectSection(kind)}
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  accessibilityHint={item.description}
                  style={({ pressed }) => [
                    styles.entry,
                    pressed && styles.pressed,
                  ]}
                >
                  <PlanIcon section={kind} />
                  <View style={styles.copy}>
                    <Typography.Caption styles={styles.accent}>
                      {item.caption}
                    </Typography.Caption>
                    <Typography.TitleSmall styles={styles.title}>
                      {item.title}
                    </Typography.TitleSmall>
                    <Typography.BodyMedium styles={styles.subtitle}>
                      {item.description}
                    </Typography.BodyMedium>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={22}
                    color={colors.textMuted}
                    importantForAccessibility="no"
                  />
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
      {creating && canCreate ? (
        <BottomSheet
          visible
          title="¿Qué quieres añadir?"
          onClose={() => setCreating(false)}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sheet}
          >
            {planSectionOrder.filter((kind) => kind !== "bills" || canManageBills).map((kind) => (
              <Pressable
                key={kind}
                accessibilityRole="button"
                onPress={() => start(kind)}
                style={({ pressed }) => [
                  styles.sheetAction,
                  pressed && styles.pressed,
                ]}
              >
                <PlanIcon section={kind} />
                <Typography.LabelLarge styles={styles.sheetLabel}>
                  {planSections[kind].action}
                </Typography.LabelLarge>
                <MaterialIcons
                  name="arrow-forward"
                  size={18}
                  color={colors.brandText}
                  importantForAccessibility="no"
                />
              </Pressable>
            ))}
          </ScrollView>
        </BottomSheet>
      ) : null}
    </SpaceScreen>
  );
}

function PlanIcon({ section }: { section: PlanSection }) {
  return (
    <View style={styles.icon} importantForAccessibility="no-hide-descendants">
      <MaterialIcons
        name={planSections[section].icon}
        size={23}
        color={colors.brandText}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  background: { backgroundColor: colors.surfaceBase },
  overview: {
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
    paddingTop: 12,
    paddingBottom: 110,
  },
  hero: { alignItems: "flex-start", gap: 12, marginBottom: 24 },
  title: { color: colors.textPrimary },
  subtitle: { color: colors.textSecondary },
  accent: { color: colors.brandText },
  create: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.brandPrimary,
  },
  createLabel: { color: colors.textInverse, flexShrink: 1 },
  directory: {
    backgroundColor: colors.surfaceBase,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  directoryLabel: { color: colors.textSecondary, marginBottom: 8 },
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderDefault,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.brandSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 3 },
  sheet: { paddingHorizontal: 20, paddingBottom: 8, gap: 4 },
  sheetAction: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderDefault,
  },
  sheetLabel: { flex: 1, color: colors.textPrimary },
  pressed: { opacity: 0.7 },
});
