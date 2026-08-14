import React from "react";
import { StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import colors from "@/src/constants/colors";
import { BillOccurrenceEffectiveStatus } from "@/src/models/BillOccurrence";

interface StatusPresentation {
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
}

// Anexo §6.1 (primitiva obligatoria) y §8.5 ("Estados y etiquetas"): texto +
// icono + tono, nunca solo color (§13: "no usar color como único
// indicador"). Extraído de BillCard (S-06.3) a un componente compartido en
// U-06.2, que es quien lo pide explícitamente. Los 4 tonos reutilizan los
// mismos hex que el anexo define como tokens semánticos (color.positive/
// negative/warning/textMuted, §5.1) bajo los nombres que ya existen en
// src/constants/colors.ts — no se crea una capa de tokens nueva.
const STATUS_PRESENTATION: Record<BillOccurrenceEffectiveStatus, StatusPresentation> = {
  scheduled: { label: "Programado", icon: "event", color: colors.textsAndIcons.main },
  due: { label: "Vence hoy", icon: "today", color: colors.complements.yellow },
  overdue: { label: "Vencido", icon: "error-outline", color: colors.error.main },
  paid: { label: "Pagado", icon: "check-circle", color: colors.success },
  skipped: { label: "Omitido", icon: "remove-circle-outline", color: colors.textsAndIcons.dark },
};

interface StatusBadgeProps {
  status: BillOccurrenceEffectiveStatus;
}

export const StatusBadge = ({ status }: StatusBadgeProps) => {
  const presentation = STATUS_PRESENTATION[status];
  return (
    <FlexBox style={styles.pill}>
      <MaterialIcons name={presentation.icon} size={16} color={presentation.color} />
      <Typography.P4.Regular styles={{ color: presentation.color }}>
        {presentation.label}
      </Typography.P4.Regular>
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
