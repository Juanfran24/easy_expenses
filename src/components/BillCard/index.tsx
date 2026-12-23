import React from "react";
import { Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import Typography from "../Typography";
import { AppButton } from "../AppButton";
import { FlexBox } from "../FlexBox";
import { FlexBetween } from "../FlexBox/FlexBetween";
import StatusBadge from "../StatusBadge";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { BillOccurrenceWithBill } from "@/src/features/bills";
import { useTheme } from "@/src/shared/theme/ThemeProvider";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { formatBillDate, formatBillOriginalDue } from "./formatBillDate";

interface BillCardProps {
  occurrence: BillOccurrenceWithBill;
  timezone: string;
  accountName?: string;
  categoryName?: string;
  frequencyLabel?: string;
  overdueCount?: number;
  onPress?: () => void;
  onMarkPaid?: () => void;
  onUndo?: () => void;
  isMutating?: boolean;
}

export const BillCard = ({
  occurrence,
  timezone,
  accountName,
  categoryName,
  frequencyLabel,
  overdueCount = 0,
  onPress,
  onMarkPaid,
  onUndo,
  isMutating = false,
}: BillCardProps) => {
  const theme = useTheme();
  const money = useMoneyFormat();
  const expenseText = theme.mode === "dark" ? color.negative : theme.colors.expense;
  const subtitle = [accountName, categoryName].filter(Boolean).join(" · ") || "Sin cuenta predeterminada";

  // El listado necesita que nombre, monto y fecha puedan leerse completos,
  // y que revisar y pagar/deshacer sean focos separados. Inicio conserva su tarjeta.
  const isListCard = frequencyLabel !== undefined;
  const paidAt = occurrence.status === "paid" ? occurrence.paidAt : undefined;
  const originalDue = isListCard && occurrence.status === "paid"
    ? formatBillOriginalDue(occurrence.dueAt, timezone)
    : undefined;
  const CardRow = isListCard ? FlexBox : FlexBetween;
  const details = (
    <>
      <CardRow style={isListCard ? styles.listDetails : undefined}>
        <FlexBox style={isListCard ? styles.listCopy : styles.compactCopy}>
          <Typography.TitleSmall numberOfLines={isListCard ? undefined : 1} ellipsizeMode="tail" styles={{ color: theme.colors.textPrimary }}>
            {occurrence.billName}
          </Typography.TitleSmall>
          <Typography.Caption
            numberOfLines={isListCard ? undefined : 1}
            ellipsizeMode="tail"
            styles={{ color: theme.colors.textMuted }}
          >
            {subtitle}
          </Typography.Caption>
        </FlexBox>
        <Typography.BodyMedium styles={{ color: expenseText, fontFamily: "Figtree_SemiBold" }}>
          -{money(occurrence.amountMinor, occurrence.currency)}
        </Typography.BodyMedium>
      </CardRow>

      <CardRow style={isListCard ? styles.listMetadata : styles.compactMetadata}>
        <Typography.Caption styles={{ color: theme.colors.textMuted }}>
          {paidAt
            ? `Pagado el ${formatBillDate(paidAt, timezone)}`
            : originalDue ?? `Vence: ${formatBillDate(occurrence.dueAt, timezone)}`}
        </Typography.Caption>
        {paidAt && originalDue ? (
          <Typography.Caption styles={{ color: theme.colors.textMuted }}>{originalDue}</Typography.Caption>
        ) : null}
        <StatusBadge status={occurrence.effectiveStatus} />
        {isListCard ? (
          <Typography.Caption styles={{ color: theme.colors.textMuted }}>
            {frequencyLabel}
          </Typography.Caption>
        ) : null}
        {isListCard && overdueCount > 1 ? (
          <Typography.LabelMedium styles={{ color: expenseText }}>
            {`${overdueCount} cuotas vencidas`}
          </Typography.LabelMedium>
        ) : null}
      </CardRow>
    </>
  );

  const actions = (
    <>
      {occurrence.status === "scheduled" && onMarkPaid && (
        <View style={{ marginTop: spacing[12] }}>
          <AppButton
            variant="secondary"
            title={isMutating ? "Marcando..." : "Marcar pagado"}
            loading={isMutating}
            onPress={onMarkPaid}
          />
        </View>
      )}
      {occurrence.status === "paid" && onUndo && (
        <View style={{ marginTop: spacing[12] }}>
          <AppButton
            variant="destructive"
            title={isMutating ? "Deshaciendo..." : "Deshacer pago"}
            accessibilityLabel={originalDue && !isMutating
              ? `Deshacer pago de ${occurrence.billName}. ${originalDue}`
              : undefined}
            loading={isMutating}
            onPress={onUndo}
          />
        </View>
      )}
    </>
  );

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.colors.surfaceCard,
      borderColor: theme.colors.borderSubtle,
      borderWidth: 1,
    },
  ];

  if (isListCard) {
    return (
      <View style={cardStyle}>
        {onPress ? (
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityHint="Revisa este pago programado"
            style={({ pressed }) => pressed ? styles.pressed : undefined}
          >
            {details}
          </Pressable>
        ) : details}
        {actions}
      </View>
    );
  }

  if (!onPress) {
    return <View style={cardStyle}>{details}{actions}</View>;
  }

  return (
    <TouchableOpacity
      style={cardStyle}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Revisar obligación ${occurrence.billName}`}
    >
      {details}
      {actions}
    </TouchableOpacity>
  );
};

export default BillCard;

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    paddingVertical: spacing[16],
    paddingHorizontal: spacing[16],
    borderCurve: "continuous",
  },
  compactCopy: {
    flex: 1,
    gap: spacing[2],
  },
  compactMetadata: {
    marginTop: spacing[10],
  },
  listCopy: {
    gap: spacing[2],
  },
  listDetails: {
    gap: spacing[6],
  },
  listMetadata: {
    marginTop: spacing[8],
    gap: spacing[4],
  },
  pressed: {
    opacity: 0.7,
  },
});
