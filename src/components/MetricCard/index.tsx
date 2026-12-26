import React from "react";
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from "react-native";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { StatusBadgeTone } from "../StatusBadge";

export interface MetricCardDelta {
  label: string;
  tone: StatusBadgeTone;
}

interface MetricCardProps {
  label: string;
  value: string;
  delta?: MetricCardDelta;
  periodLabel?: string;
  valueColor?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

const DELTA_COLOR: Record<StatusBadgeTone, string> = {
  positive: color.positive,
  negative: color.negative,
  warning: color.warning,
  neutral: color.textMuted,
};

// Anexo §6.2 ("MetricCard: etiqueta, valor, delta y contexto de periodo, con
// drill-down opcional") y U-09.2. `accessibilityLabel` agrupa etiqueta +
// valor + delta + periodo en un único nodo enfocable: sin esto, un lector de
// pantalla se detiene en 2-3 `Text` sueltos ("Ingresos", "$100.000") sin
// relación explícita entre sí — la "alternativa textual de cada métrica"
// que pide S-09.4 es justo esta agrupación, no solo que el texto exista.
export const MetricCard = ({
  label,
  value,
  delta,
  periodLabel,
  valueColor,
  onPress,
  style,
}: MetricCardProps) => {
  const accessibilityLabel = [label, value, delta?.label, periodLabel]
    .filter((part): part is string => !!part)
    .join(", ");

  const body = (
    <>
      <Typography.P4.Regular styles={{ color: color.textMuted }}>{label}</Typography.P4.Regular>
      <Typography.H6.SemiBold styles={valueColor ? { color: valueColor } : undefined}>
        {value}
      </Typography.H6.SemiBold>
      {delta ? (
        <Typography.P4.Regular styles={{ color: DELTA_COLOR[delta.tone] }}>
          {delta.label}
        </Typography.P4.Regular>
      ) : null}
      {periodLabel ? (
        <Typography.P4.Regular styles={{ color: color.textMuted }}>
          {periodLabel}
        </Typography.P4.Regular>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={[styles.card, style]} accessible accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {body}
    </TouchableOpacity>
  );
};

export default MetricCard;

const styles = StyleSheet.create({
  card: {
    gap: spacing[4],
    padding: spacing[12],
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.borderSubtle,
    borderRadius: radius.surface,
    borderCurve: "continuous",
  },
});
