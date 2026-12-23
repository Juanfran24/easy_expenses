import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { darkTheme, immersiveChrome } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

/** Goes through months or years. Without a handler, that direction is disabled. */
export function PeriodStepper({ label, spokenLabel = label, unit, onPrevious, onNext }: { label: string; spokenLabel?: string; unit: "Mes" | "Año"; onPrevious?: () => void; onNext?: () => void }) {
  const arrow = (label: string, icon: "chevron-left" | "chevron-right", onPress?: () => void) => (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      style={({ pressed }) => [styles.arrow, (pressed || !onPress) && styles.dimmed]}
    >
      <View style={styles.circle}><MaterialIcons name={icon} size={24} color={colors.textPrimary} importantForAccessibility="no" /></View>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {arrow(`${unit} anterior`, "chevron-left", onPrevious)}
      <Typography.LabelMedium accessibilityLabel={spokenLabel} accessibilityLiveRegion="polite" styles={styles.month}>{label}</Typography.LabelMedium>
      {arrow(`${unit} siguiente`, "chevron-right", onNext)}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: "row", alignItems: "center" },
  arrow: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  circle: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: immersiveChrome.border, backgroundColor: immersiveChrome.surface, alignItems: "center", justifyContent: "center" },
  dimmed: { opacity: 0.35 },
  month: { color: colors.textPrimary, minWidth: 72, textAlign: "center" },
});
