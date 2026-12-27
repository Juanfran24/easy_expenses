import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { describeMaskedMoney } from "@/src/domain/money";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { StatusBadgeTone } from "../StatusBadge";

interface AttentionCardProps {
  tone: StatusBadgeTone;
  title: string;
  description?: string;
  ctaLabel?: string;
  onPress?: () => void;
}

const TONE_PRESENTATION: Record<
  StatusBadgeTone,
  { icon: keyof typeof MaterialIcons.glyphMap; color: string }
> = {
  positive: { icon: "check-circle", color: color.positive },
  negative: { icon: "error", color: color.negative },
  warning: { icon: "warning", color: color.warning },
  neutral: { icon: "info", color: color.textMuted },
};

// Anexo §6.4 (deuda de `NotificationCard`: "solo comunica urgencia roja y no
// define acción") y U-09.2. Tono + icono (nunca solo color, §9.3) y un CTA
// de texto explícito en vez de una flecha muda; el tono lo decide quien
// llama (cada `Insight` de S-09.3 no trae tono propio, es presentación).
export const AttentionCard = ({ tone, title, description, ctaLabel, onPress }: AttentionCardProps) => {
  const presentation = TONE_PRESENTATION[tone];
  const accessibilityLabel = describeMaskedMoney([title, description, ctaLabel]
    .filter((part): part is string => !!part)
    .join(". "));

  const content = (
    <FlexBox style={styles.row}>
      <MaterialIcons name={presentation.icon} size={24} color={presentation.color} />
      <FlexBox style={styles.textContainer}>
        <Typography.BodyMedium>{title}</Typography.BodyMedium>
        {description ? (
          <Typography.Caption styles={{ color: color.textMuted }}>{description}</Typography.Caption>
        ) : null}
        {ctaLabel ? (
          <Typography.LabelMedium styles={{ color: presentation.color, marginTop: spacing[4] }}>
            {ctaLabel}
          </Typography.LabelMedium>
        ) : null}
      </FlexBox>
      {onPress ? <MaterialIcons name="chevron-right" size={24} color={color.textMuted} /> : null}
    </FlexBox>
  );

  if (!onPress) {
    return (
      <View style={[styles.card, { borderLeftColor: presentation.color }]}>{content}</View>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.card, { borderLeftColor: presentation.color }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {content}
    </TouchableOpacity>
  );
};

export default AttentionCard;

const styles = StyleSheet.create({
  card: {
    minHeight: 48,
    justifyContent: "center",
    borderRadius: radius.surface,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: color.borderSubtle,
    borderLeftWidth: 4,
    backgroundColor: color.surface,
    padding: spacing[16],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
  },
  textContainer: {
    flex: 1,
    gap: spacing[4],
  },
});
