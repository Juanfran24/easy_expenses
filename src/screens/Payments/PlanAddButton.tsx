import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";
import { planSections, type PlanSection } from "@/src/components/PlanningForm/sections";

const { colors } = darkTheme;
const bottom = 95;
const height = 56;
export const planAddListPadding = bottom + height + 16;

export function PlanAddButton({ section, onPress }: { section: PlanSection; onPress: () => void }) {
  const label = planSections[section].action;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <MaterialIcons name="add" size={24} color={colors.textInverse} importantForAccessibility="no" />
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
    paddingVertical: 10,
    borderRadius: 100,
    backgroundColor: colors.brandPrimary,
    elevation: 5,
  },
  label: { color: colors.textInverse, flexShrink: 1 },
  pressed: { opacity: 0.75 },
});
