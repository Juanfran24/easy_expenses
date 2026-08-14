import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { FlexBetween } from "../FlexBox/FlexBetween";
import StatusBadge from "../StatusBadge";
import colors from "@/src/constants/colors";
import { formatMoney } from "@/src/domain/money";
import { BillOccurrenceWithBill } from "@/src/features/bills";

interface BillCardProps {
  occurrence: BillOccurrenceWithBill;
  timezone: string;
  accountName?: string;
  categoryName?: string;
  onPress?: () => void;
}

const formatDueAt = (dueAt: Date, timezone: string): string =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: timezone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dueAt);

// Anexo §6.4/§8.5: reemplaza a PaymentCard, que mostraba `createdAt` en vez
// del vencimiento y no tenía ningún concepto de estado. `onPress` (S-06.4)
// abre el formulario para revisar/editar la obligación — "Marcar pagado"
// sigue sin acción propia (batch atómico de S-06.5, todavía no existe).
export const BillCard = ({ occurrence, timezone, accountName, categoryName, onPress }: BillCardProps) => {
  const subtitle = [accountName, categoryName].filter(Boolean).join(" · ") || "Sin cuenta predeterminada";

  const content = (
    <>
      <FlexBetween>
        <FlexBox style={{ flex: 1, gap: 2 }}>
          <Typography.H6.SemiBold numberOfLines={1} ellipsizeMode="tail">
            {occurrence.billName}
          </Typography.H6.SemiBold>
          <Typography.P4.Regular
            numberOfLines={1}
            ellipsizeMode="tail"
            styles={{ color: colors.textsAndIcons.dark }}
          >
            {subtitle}
          </Typography.P4.Regular>
        </FlexBox>
        <Typography.H6.SemiBold styles={{ color: colors.error.main }}>
          -{formatMoney(occurrence.amountMinor, occurrence.currency)}
        </Typography.H6.SemiBold>
      </FlexBetween>

      <FlexBetween style={{ marginTop: 10 }}>
        <Typography.P4.Regular styles={{ color: colors.textsAndIcons.dark }}>
          {occurrence.status === "paid" && occurrence.paidAt
            ? `Pagado el ${formatDueAt(occurrence.paidAt, timezone)}`
            : `Vence: ${formatDueAt(occurrence.dueAt, timezone)}`}
        </Typography.P4.Regular>
        <StatusBadge status={occurrence.effectiveStatus} />
      </FlexBetween>
    </>
  );

  if (!onPress) {
    return <View style={styles.card}>{content}</View>;
  }

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Revisar obligación ${occurrence.billName}`}
    >
      {content}
    </TouchableOpacity>
  );
};

export default BillCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.backgrounds.medium,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
});
