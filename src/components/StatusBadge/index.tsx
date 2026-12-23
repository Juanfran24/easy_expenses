import React from "react";
import { StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { color } from "@/src/shared/theme/colors";

export type StatusBadgeTone = "positive" | "negative" | "warning" | "neutral";

const TONE_COLOR: Record<StatusBadgeTone, string> = {
  positive: color.positive,
  negative: color.negative,
  warning: color.warning,
  neutral: color.textMuted,
};

interface StatusBadgeProps {
  label: string;
  tone: StatusBadgeTone;
  icon?: keyof typeof MaterialIcons.glyphMap;
}

// Texto + icono + tono, nunca solo color (anexo §13).
export const StatusBadge = ({ label, tone, icon }: StatusBadgeProps) => {
  const tint = TONE_COLOR[tone];
  return (
    <FlexBox style={styles.pill}>
      {icon ? <MaterialIcons name={icon} size={16} color={tint} /> : null}
      <Typography.P4.Regular styles={{ color: tint }}>{label}</Typography.P4.Regular>
    </FlexBox>
  );
};

export default StatusBadge;

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});
