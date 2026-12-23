import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";
import { formatMonth } from "@/src/utils/dateFormat";
import { monthLabel } from "@/src/components/ReportTrendChart/monthLabel";

const { colors } = darkTheme;

/** The only month control in Reportes. Without a handler, that direction is disabled. */
export function MonthStepper({ periodKey, onPrevious, onNext }: { periodKey: string; onPrevious?: () => void; onNext?: () => void }) {
  const arrow = (label: string, icon: "chevron-left" | "chevron-right", onPress?: () => void) => (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      style={({ pressed }) => [styles.arrow, (pressed || !onPress) && styles.dimmed]}
    >
      <MaterialIcons name={icon} size={24} color={colors.textPrimary} importantForAccessibility="no" />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {arrow("Mes anterior", "chevron-left", onPrevious)}
      <Typography.LabelMedium accessibilityLabel={monthLabel(periodKey)} accessibilityLiveRegion="polite" styles={styles.month}>{formatMonth(periodKey)}</Typography.LabelMedium>
      {arrow("Mes siguiente", "chevron-right", onNext)}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: "row", alignItems: "center", marginRight: -12 },
  arrow: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  dimmed: { opacity: 0.35 },
  month: { color: colors.textPrimary, minWidth: 72, textAlign: "center" },
});
