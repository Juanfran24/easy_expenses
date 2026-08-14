import React from "react";
import { StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { FlexBetween } from "../FlexBox/FlexBetween";
import colors from "@/src/constants/colors";
import { formatMoney } from "@/src/domain/money";
import { BillOccurrenceWithBill } from "@/src/features/bills";
import { BillOccurrenceEffectiveStatus } from "@/src/models/BillOccurrence";

interface StatusPresentation {
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
}

// Anexo §8.5 "Estados y etiquetas": texto + icono + tono, nunca solo color
// (§13: "no usar color como único indicador"). Los cuatro tonos reutilizan
// los mismos hex que el anexo define como tokens semánticos (color.positive/
// negative/warning/textMuted, §5.1) bajo los nombres que ya existen en
// src/constants/colors.ts — no se crea una capa de tokens nueva en esta
// sesión, solo se mapea el valor correcto.
const STATUS_PRESENTATION: Record<BillOccurrenceEffectiveStatus, StatusPresentation> = {
  scheduled: { label: "Programado", icon: "event", color: colors.textsAndIcons.main },
  due: { label: "Vence hoy", icon: "today", color: colors.complements.yellow },
  overdue: { label: "Vencido", icon: "error-outline", color: colors.error.main },
  paid: { label: "Pagado", icon: "check-circle", color: colors.success },
  skipped: { label: "Omitido", icon: "remove-circle-outline", color: colors.textsAndIcons.dark },
};

interface BillCardProps {
  occurrence: BillOccurrenceWithBill;
  timezone: string;
  accountName?: string;
  categoryName?: string;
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
// del vencimiento y no tenía ningún concepto de estado. Sin acciones todavía
// ("Marcar pagado" es el batch atómico de S-06.5, "Editar/Eliminar" viven en
// el formulario de S-06.4) — esta sesión es un listado de solo lectura, así
// que la tarjeta no ofrece ningún control que no tenga un flujo real detrás
// (prohibición del plan §4: "no dejes botones sin acción").
export const BillCard = ({ occurrence, timezone, accountName, categoryName }: BillCardProps) => {
  const status = STATUS_PRESENTATION[occurrence.effectiveStatus];
  const subtitle = [accountName, categoryName].filter(Boolean).join(" · ") || "Sin cuenta predeterminada";

  return (
    <View style={styles.card}>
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
        <FlexBox style={styles.statusPill}>
          <MaterialIcons name={status.icon} size={16} color={status.color} />
          <Typography.P4.Regular styles={{ color: status.color }}>
            {status.label}
          </Typography.P4.Regular>
        </FlexBox>
      </FlexBetween>
    </View>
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
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
});
