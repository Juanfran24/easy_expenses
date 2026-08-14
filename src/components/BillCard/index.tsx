import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Typography from "../Typography";
import { AppButton } from "../AppButton";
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
  // S-06.5: batch atómico de "Marcar pagado"/"deshacer" (plan §8.3). Solo se
  // ofrece la acción que corresponde al estado PERSISTIDO (no al efectivo):
  // `onMarkPaid` con `occurrence.status === "scheduled"` (cubre due/overdue,
  // que en disco siguen siendo "scheduled") y `onUndo` con `status ===
  // "paid"`; "skipped" es terminal, sin acción (billInvariants.ts). El
  // caller (BillsListV2) decide si `onMarkPaid` ejecuta directo o `onUndo`
  // abre el `ConfirmDialog` — aquí solo se renderiza el botón.
  onMarkPaid?: () => void;
  onUndo?: () => void;
  isMutating?: boolean;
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
// abre el formulario para revisar/editar la obligación. "Marcar pagado"/
// "Deshacer pago" (S-06.5) son botones anidados dentro de la tarjeta
// tappable: React Native resuelve el toque al respondedor más profundo, así
// que tocarlos no dispara también el `onPress` de la tarjeta (mismo patrón
// que el botón de archivar dentro de la fila de Configuration/Accounts).
export const BillCard = ({
  occurrence,
  timezone,
  accountName,
  categoryName,
  onPress,
  onMarkPaid,
  onUndo,
  isMutating = false,
}: BillCardProps) => {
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

      {occurrence.status === "scheduled" && onMarkPaid && (
        <View style={{ marginTop: 12 }}>
          <AppButton
            variant="outlined"
            title={isMutating ? "Marcando..." : "Marcar pagado"}
            disabled={isMutating}
            onPress={onMarkPaid}
          />
        </View>
      )}
      {occurrence.status === "paid" && onUndo && (
        <View style={{ marginTop: 12 }}>
          <AppButton
            variant="outlined"
            tone="destructive"
            title={isMutating ? "Deshaciendo..." : "Deshacer pago"}
            disabled={isMutating}
            onPress={onUndo}
          />
        </View>
      )}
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
