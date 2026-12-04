import React from "react";
import { StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { color } from "@/src/shared/theme/colors";
import { BillOccurrenceEffectiveStatus } from "@/src/models/BillOccurrence";

interface StatusPresentation {
  label: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  color: string;
}

// Anexo §6.1 (primitiva obligatoria) y §8.5 ("Estados y etiquetas"): texto +
// icono + tono, nunca solo color (§13: "no usar color como único
// indicador").
const STATUS_PRESENTATION: Record<BillOccurrenceEffectiveStatus, StatusPresentation> = {
  scheduled: { label: "Programado", icon: "event", color: color.textPrimary },
  due: { label: "Vence hoy", icon: "today", color: color.warning },
  overdue: { label: "Vencido", icon: "error-outline", color: color.negative },
  paid: { label: "Pagado", icon: "check-circle", color: color.positive },
  skipped: { label: "Omitido", icon: "remove-circle-outline", color: color.textMuted },
};

export type StatusBadgeTone = "positive" | "negative" | "warning" | "neutral";

const TONE_COLOR: Record<StatusBadgeTone, string> = {
  positive: color.positive,
  negative: color.negative,
  warning: color.warning,
  neutral: color.textMuted,
};

// U-04.5: el §6.1 del anexo describe esta primitiva como genérica ("estados
// financieros"), pero hasta esta sesión el único caller (`BillCard`) la
// dejó acoplada a `BillOccurrenceEffectiveStatus`. `AccountCard` necesita
// un estado que ese enum no cubre ("Archivada"), así que se añade una
// segunda forma aditiva `{label, tone, icon?}` — `BillCard` sigue pasando
// solo `status` sin ningún cambio.
type StatusBadgeProps =
  | { status: BillOccurrenceEffectiveStatus }
  | { label: string; tone: StatusBadgeTone; icon?: keyof typeof MaterialIcons.glyphMap };

export const StatusBadge = (props: StatusBadgeProps) => {
  const presentation: StatusPresentation =
    "status" in props
      ? STATUS_PRESENTATION[props.status]
      : { label: props.label, icon: props.icon, color: TONE_COLOR[props.tone] };
  return (
    <FlexBox style={styles.pill}>
      {presentation.icon ? (
        <MaterialIcons name={presentation.icon} size={16} color={presentation.color} />
      ) : null}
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
