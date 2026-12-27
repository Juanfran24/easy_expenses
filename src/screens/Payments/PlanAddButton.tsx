import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;
const labels = {
  bills: "Nuevo pago",
  budgets: "Nuevo presupuesto",
  goals: "Nueva meta",
} as const;
export type PlanSection = keyof typeof labels;

const bottom = 95;
const height = 48;
export const planAddListPadding = bottom + height + 16;

export function PlanAddButton({ section, onPress }: { section: PlanSection; onPress: () => void }) {
  const label = labels[section];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <MaterialIcons name="add" size={20} color={colors.textInverse} importantForAccessibility="no" />
      <Typography.LabelMedium styles={styles.label}>{label}</Typography.LabelMedium>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    right: 20,
    bottom,
    minHeight: height,
    maxWidth: "85%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: colors.brandPrimary,
    elevation: 5,
  },
  label: { color: colors.textInverse, flexShrink: 1 },
  pressed: { opacity: 0.75 },
});
