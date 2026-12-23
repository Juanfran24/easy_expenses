import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { useTheme } from "@/src/shared/theme/ThemeProvider";

interface FlowOverviewProps {
  income: number;
  expense: number;
  previousIncome: number;
  previousExpense: number;
  net: number;
  savingsRate: number | null;
  deltaLabel: string;
  currency: string;
  periodSelector: React.ReactNode;
  onRegister?: () => void;
}

/** Shared scale across both metrics and periods; an empty rail is a true zero. */
export function FlowOverview({
  income, expense, previousIncome, previousExpense, net, savingsRate,
  deltaLabel, currency, periodSelector, onRegister,
}: FlowOverviewProps) {
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const hasFlow = income !== 0 || expense !== 0;
  const hasComparison = previousIncome !== 0 || previousExpense !== 0;
  const scale = Math.max(1, income, expense, previousIncome, previousExpense);
  const entries = [
    { label: "Ingresos", amount: income, previous: previousIncome, tint: colors.income },
    { label: "Gastos", amount: expense, previous: previousExpense, tint: colors.expense },
  ];
  const panelStyle = [styles.panel, { backgroundColor: colors.surfaceCard, borderColor: colors.borderSubtle }];

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Typography.TitleMedium accessibilityRole="header" styles={{ color: colors.textPrimary }}>Resumen mensual</Typography.TitleMedium>
        <View style={[styles.period, { backgroundColor: colors.surfaceCard }]}>{periodSelector}</View>
      </View>
      {!hasFlow ? (
        <View style={panelStyle}>
          <Typography.LabelLarge styles={{ color: colors.textPrimary }}>No hay ingresos ni gastos confirmados</Typography.LabelLarge>
          <Typography.BodyMedium styles={{ color: colors.textSecondary }}>
            Las transferencias entre tus cuentas no cuentan en este resumen.
          </Typography.BodyMedium>
          {onRegister ? (
            <Pressable onPress={onRegister} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
              <Typography.LabelMedium styles={{ color: colors.textPrimary, flexShrink: 1 }}>Registrar movimiento</Typography.LabelMedium>
              <Feather name="arrow-right" size={16} color={colors.brandText} importantForAccessibility="no" />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={panelStyle}>
          <View style={styles.balance} accessible accessibilityLabel={describeMaskedMoney(`Balance del mes, ingresos menos gastos: ${money(net, currency)}`)}>
            <Typography.LabelMedium styles={{ color: colors.textSecondary }}>Balance del mes</Typography.LabelMedium>
            <Typography.Display styles={[styles.amount, { color: colors.textPrimary }]}>{money(net, currency)}</Typography.Display>
            <Typography.Caption styles={{ color: colors.textMuted }}>Ingresos menos gastos</Typography.Caption>
          </View>
          <View style={styles.chart}>
            {entries.map(({ label, amount, previous, tint }) => (
              <View key={label} style={styles.metric} accessible accessibilityLabel={describeMaskedMoney(`${label}: ${money(amount, currency)}${hasComparison ? `; mes anterior: ${money(previous, currency)}` : ""}`)}>
                <View style={styles.line}>
                  <Typography.BodyMedium styles={{ color: colors.textSecondary }}>{label}</Typography.BodyMedium>
                  <Typography.LabelLarge styles={[styles.amount, { color: colors.textPrimary }]}>{money(amount, currency)}</Typography.LabelLarge>
                </View>
                <View style={[styles.track, { backgroundColor: colors.surfaceSubtle }]}>
                  <View style={[styles.fill, { backgroundColor: tint, width: `${amount / scale * 100}%` }]} />
                  {hasComparison ? (
                    <View style={[styles.marker, { left: `${previous / scale * 100}%`, marginLeft: previous === 0 ? 0 : -2, backgroundColor: colors.textPrimary }]} />
                  ) : null}
                </View>
              </View>
            ))}
            {hasComparison ? (
              <View style={styles.legend}>
                <View style={[styles.legendMarker, { backgroundColor: colors.textPrimary }]} />
                <Typography.Caption styles={{ color: colors.textMuted }}>Total del mes anterior</Typography.Caption>
              </View>
            ) : null}
          </View>
          {(hasComparison && deltaLabel) || savingsRate !== null ? (
            <View style={[styles.foot, { borderTopColor: colors.borderSubtle }]}>
              {hasComparison && deltaLabel ? <Typography.Caption styles={{ color: colors.textMuted }}>{deltaLabel}</Typography.Caption> : null}
              {savingsRate !== null ? (
                <View style={styles.line}>
                  <Typography.Caption styles={{ color: colors.textMuted }}>Tasa de ahorro</Typography.Caption>
                  <Typography.LabelMedium styles={[styles.amount, { color: colors.textPrimary }]}>{savingsRate}%</Typography.LabelMedium>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  heading: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  period: { maxWidth: "100%", borderRadius: 12 },
  panel: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 16 },
  balance: { gap: 4 },
  amount: { fontVariant: ["tabular-nums"], flexShrink: 1 },
  chart: { gap: 12 },
  metric: { gap: 6 },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  track: { height: 8, borderRadius: 4, position: "relative" },
  fill: { height: "100%", borderRadius: 4 },
  marker: { position: "absolute", top: -2, bottom: -2, width: 2, borderRadius: 1 },
  legend: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendMarker: { width: 2, height: 10, borderRadius: 1 },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 6 },
  link: { minHeight: 48, flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6 },
  pressed: { opacity: 0.65 },
});
