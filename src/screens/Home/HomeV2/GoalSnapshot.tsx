import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather, MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { GoalProgress } from "@/src/features/goals";
import type { SavingsGoal } from "@/src/models/SavingsGoal";
import { formatDay } from "@/src/utils/dateFormat";
import { useTheme } from "@/src/shared/theme/ThemeProvider";

export function GoalSnapshot({ goal, progress, onPress, onEdit }: {
  goal: SavingsGoal;
  progress: GoalProgress;
  onPress: () => void;
  onEdit?: () => void;
}) {
  const { colors, mode } = useTheme();
  const money = useMoneyFormat();
  const percentage = Math.min(Math.max(progress.progressRatio, 0), 1) * 100;
  const percentageLabel = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(percentage);
  const contributed = money(progress.contributedMinor, goal.currency);
  const target = money(goal.targetAmountMinor, goal.currency);
  const date = goal.targetDate ? formatDay(goal.targetDate) : undefined;

  return (
    <View style={[styles.panel, { borderColor: colors.borderDefault }]}>
      <View style={styles.heading}>
        <View style={[styles.icon, { backgroundColor: colors.brandSubtle }]} importantForAccessibility="no-hide-descendants">
          <MaterialIcons name={goal.icon as React.ComponentProps<typeof MaterialIcons>["name"]} size={18} color={colors.brandText} />
        </View>
        <Typography.TitleSmall styles={[styles.name, { color: colors.textPrimary }]}>{goal.name}</Typography.TitleSmall>
        {onEdit ? (
          <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Editar meta ${goal.name}`} style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
            <Feather name="edit-2" size={17} color={colors.textSecondary} importantForAccessibility="no" />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.heading}>
        <Typography.BodyMedium styles={{ color: colors.textSecondary }}>{contributed} de {target}</Typography.BodyMedium>
        <Typography.LabelLarge styles={{ color: mode === "dark" ? colors.brandText : colors.textPrimary, fontVariant: ["tabular-nums"] }}>{percentageLabel} %</Typography.LabelLarge>
      </View>
      <View style={[styles.track, { backgroundColor: colors.borderDefault }]} accessible accessibilityRole="progressbar" accessibilityLabel={`Progreso de ${goal.name}`} accessibilityValue={{ text: `${percentageLabel} %` }}>
        <View style={[styles.fill, { width: `${percentage}%`, backgroundColor: colors.brandPrimary }]} />
      </View>
      <View style={[styles.footer, { borderTopColor: colors.borderSubtle }]}>
        {date ? <Typography.Caption styles={{ color: colors.textMuted }}>Fecha objetivo: {date}</Typography.Caption> : null}
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Ver aportes de ${goal.name}`} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Typography.LabelMedium styles={{ color: colors.textPrimary, flexShrink: 1 }}>Ver aportes</Typography.LabelMedium>
          <Feather name="arrow-right" size={16} color={colors.brandText} importantForAccessibility="no" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 8 },
  heading: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  icon: { width: 32, height: 32, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  name: { flex: 1, minWidth: 0, marginVertical: 8 },
  edit: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3 },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", borderTopWidth: StyleSheet.hairlineWidth, marginTop: 8, columnGap: 12 },
  link: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6 },
  pressed: { opacity: 0.65 },
});
