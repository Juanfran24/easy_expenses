import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import type { CurrencyCode } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { ReportSummary } from "@/src/features/reports/buildReportSummary";
import { darkTheme } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

export function FlowHero({ month, currency, flow }: {
  month: string; currency: CurrencyCode; flow: ReportSummary["flow"];
}) {
  const money = useMoneyFormat();
  const { current, previous, netDeltaMinor } = flow;
  const { width, fontScale } = useWindowDimensions();
  return (
    <LinearGradient colors={[colors.surfaceElevated, colors.surfaceCard]} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={styles.hero}>
      <View style={styles.head} accessibilityLiveRegion="polite">
        <Typography.LabelMedium styles={styles.month}>{month}</Typography.LabelMedium>
        <Typography.TitleMedium accessibilityRole="header">Balance del mes</Typography.TitleMedium>
        <Typography.Display styles={styles.balance}>{money(current.netMinor, currency)}</Typography.Display>
        <Typography.BodyMedium styles={styles.sub}>Ingresos menos gastos confirmados</Typography.BodyMedium>
        {(previous.incomeMinor || previous.expenseMinor) && netDeltaMinor !== 0 ? (
          <Typography.Caption styles={styles.sub}>{money(Math.abs(netDeltaMinor), currency)} {netDeltaMinor > 0 ? "más" : "menos"} que el mes anterior</Typography.Caption>
        ) : null}
      </View>
      <View style={[styles.tiles, width / fontScale < 350 && { flexDirection: "column" }]}>
        {([
          ["Entradas", "south-west", current.incomeMinor, colors.brandPrimary],
          ["Salidas", "north-east", current.expenseMinor, colors.warning],
        ] as const).map(([label, icon, amount, tint]) => (
          <View key={label} style={styles.tile}>
            <View style={styles.caption}>
              <MaterialIcons name={icon} color={tint} size={16} importantForAccessibility="no" />
              <Typography.LabelMedium styles={styles.sub}>{label}</Typography.LabelMedium>
            </View>
            <Typography.TitleSmall styles={styles.numeric}>{money(amount, currency)}</Typography.TitleSmall>
          </View>
        ))}
      </View>
      {current.savingsRate !== null ? <Typography.Caption styles={styles.sub}>Tasa de ahorro · {current.savingsRate} %</Typography.Caption> : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 28, padding: 20, borderWidth: 1, borderColor: colors.borderDefault, gap: 18 },
  head: { gap: 5 },
  month: { color: colors.brandText },
  balance: { color: colors.textPrimary, fontSize: 40, lineHeight: 52, fontVariant: ["tabular-nums"] },
  numeric: { color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  sub: { color: colors.textSecondary, flexShrink: 1 },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flexGrow: 1, flexShrink: 1, minWidth: 0, padding: 12, gap: 6, borderRadius: 14, backgroundColor: colors.surfaceBase },
  caption: { flexDirection: "row", alignItems: "center", gap: 6 },
});
