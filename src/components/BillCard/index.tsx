import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { AppButton } from "../AppButton";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { BillOccurrenceWithBill } from "@/src/features/bills";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { formatDayInSentence } from "@/src/utils/dateFormat";
import { formatBillOriginalDue } from "./formatBillDate";

interface BillCardProps {
  occurrence: BillOccurrenceWithBill;
  timezone: string;
  accountName?: string;
  categoryName?: string;
  /** «Mensual», «Cada 2 meses». Omit it for one-off payments. */
  frequencyLabel?: string;
  overdueCount?: number;
  onPress?: () => void;
  onMarkPaid?: () => void;
  onUndo?: () => void;
  isMutating?: boolean;
}

type Status = { text: string; color: string; icon?: keyof typeof MaterialIcons.glyphMap };

const describeStatus = (occurrence: BillOccurrenceWithBill, timezone: string): Status => {
  const due = formatDayInSentence(occurrence.dueAt, timezone);
  switch (occurrence.effectiveStatus) {
    case "overdue": return { text: `Venció el ${due}`, color: color.negative, icon: "error-outline" };
    case "due": return { text: "Vence hoy", color: color.warning, icon: "today" };
    case "paid": return {
      text: occurrence.paidAt ? `Pagado el ${formatDayInSentence(occurrence.paidAt, timezone)}` : "Pagado",
      color: color.positive,
      icon: "check-circle",
    };
    case "skipped": return { text: "Omitido", color: color.textMuted, icon: "remove-circle-outline" };
    default: return { text: `Vence el ${due}`, color: color.textPrimary };
  }
};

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
  const money = useMoneyFormat();
  const subtitle = [accountName, categoryName, frequencyLabel].filter(Boolean).join(" · ") || "Sin cuenta elegida";
  const status = describeStatus(occurrence, timezone);
  const originalDue = occurrence.status === "paid" ? formatBillOriginalDue(occurrence.dueAt, timezone) : undefined;

  const details = (
    <>
      <View style={styles.row}>
        <Typography.TitleSmall styles={styles.name}>{occurrence.billName}</Typography.TitleSmall>
        {/* Sin signo ni rojo: mientras esté pendiente, ese dinero no ha salido. */}
        <Typography.TitleSmall styles={styles.amount}>{money(occurrence.amountMinor, occurrence.currency)}</Typography.TitleSmall>
      </View>
      <View style={styles.row}>
        <Typography.Caption styles={styles.muted}>{subtitle}</Typography.Caption>
        <Typography.Caption styles={[styles.status, { color: status.color }]} accessibilityLabel={status.text}>
          {status.icon ? <><MaterialIcons name={status.icon} size={16} />{" "}</> : null}
          <Text>{status.text}</Text>
        </Typography.Caption>
      </View>
      {originalDue ? <Typography.Caption styles={styles.muted}>{originalDue}</Typography.Caption> : null}
      {overdueCount > 1 ? (
        <Typography.LabelMedium styles={{ color: color.negative }}>{`${overdueCount} pagos vencidos`}</Typography.LabelMedium>
      ) : null}
    </>
  );

  return (
    <View style={styles.card}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityHint="Revisa este pago programado"
          style={({ pressed }) => [styles.details, pressed && styles.pressed]}
        >
          {details}
        </Pressable>
      ) : <View style={styles.details}>{details}</View>}
      {occurrence.status === "scheduled" && onMarkPaid ? (
        <AppButton
          variant="secondary"
          title={isMutating ? "Marcando..." : "Marcar pagado"}
          accessibilityLabel={!isMutating ? `Marcar pagado: ${occurrence.billName}. ${status.text}` : undefined}
          loading={isMutating}
          onPress={onMarkPaid}
        />
      ) : null}
      {occurrence.status === "paid" && onUndo ? (
        <AppButton
          variant="destructive"
          title={isMutating ? "Deshaciendo..." : "Deshacer pago"}
          accessibilityLabel={!isMutating ? `Deshacer pago de ${occurrence.billName}. ${originalDue}` : undefined}
          loading={isMutating}
          onPress={onUndo}
        />
      ) : null}
    </View>
  );
};

export default BillCard;

const styles = StyleSheet.create({
  card: {
    gap: spacing[12],
    padding: spacing[16],
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: color.surfaceElevated,
    backgroundColor: color.surface,
  },
  details: { gap: spacing[4] },
  // Con letra grande, el monto y la fecha bajan a su propia línea en vez de cortarse.
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: spacing[12], rowGap: spacing[2] },
  name: { color: color.textPrimary, flexShrink: 1 },
  amount: { color: color.textPrimary, fontVariant: ["tabular-nums"] },
  muted: { color: color.textMuted, flexShrink: 1 },
  // Ocupa el resto de la fila: con el ancho justo, Android partía «Vence hoy» en dos líneas.
  status: { flexGrow: 1, flexShrink: 1, textAlign: "right" },
  pressed: { opacity: 0.7 },
});
