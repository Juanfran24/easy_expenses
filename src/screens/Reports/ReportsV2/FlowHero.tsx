import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Typography from "@/src/components/Typography";
import type { CurrencyCode } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { previousPeriodKey } from "@/src/features/home/buildDashboard";
import type { ReportSummary } from "@/src/features/reports/buildReportSummary";
import { darkTheme } from "@/src/shared/theme/semantic";
import { radius } from "@/src/shared/theme/radius";
import { monthName } from "@/src/utils/dateFormat";

const { colors } = darkTheme;

/** Answers «cuánto gasté» first; the chart goes in the middle and the balance closes the card. */
export function FlowHero({ periodKey, currentYear, currency, flow, children }: {
  periodKey: string; currentYear: string; currency: CurrencyCode; flow: ReportSummary["flow"]; children: React.ReactNode;
}) {
  const money = useMoneyFormat();
  // With large text the two totals go one under the other instead of breaking a figure.
  const { fontScale } = useWindowDimensions();
  const { current, previous, expenseDeltaMinor } = flow;
  const [year] = periodKey.split("-");
  const previousMonth = monthName(previousPeriodKey(periodKey));
  const comparison = !previous.incomeMinor && !previous.expenseMinor ? undefined
    : !previous.expenseMinor ? (current.expenseMinor ? `Sin gastos en ${previousMonth}` : undefined)
    : expenseDeltaMinor === 0 ? `Igual que en ${previousMonth}`
    : `${money(Math.abs(expenseDeltaMinor), currency)} ${expenseDeltaMinor > 0 ? "más" : "menos"} que en ${previousMonth}`;
  const rate = current.savingsRate;
  const balanceNote = rate === null ? undefined
    : current.netMinor < 0 ? "Gastaste más de lo que ingresó"
    : current.netMinor === 0 ? "Gastaste todo lo que ingresó"
    : `Te quedó ${rate === 0 ? "menos del 1" : `el ${rate}`} % de lo que ingresó`;

  return (
    <View style={styles.card}>
      <View accessibilityLiveRegion="polite">
        <Typography.Caption styles={styles.muted}>{`Gastaste en ${monthName(periodKey)}${year === currentYear ? "" : ` de ${year}`}`}</Typography.Caption>
        <Typography.Figure adjustsFontSizeToFit numberOfLines={1} styles={styles.numeric}>{money(current.expenseMinor, currency)}</Typography.Figure>
        {comparison ? <Typography.Caption styles={styles.text}>{comparison}</Typography.Caption> : null}
      </View>
      <View style={styles.legend}>
        {([
          ["Ingresos", current.incomeMinor, colors.incomeFill],
          ["Gastos", current.expenseMinor, colors.expenseFill],
        ] as const).map(([label, amount, tint]) => (
          <View key={label} style={[styles.series, { flexBasis: 120 * Math.max(1, fontScale) }]}>
            <View style={styles.seriesName}>
              <View style={[styles.swatch, { backgroundColor: tint }]} importantForAccessibility="no" />
              <Typography.Caption styles={styles.muted}>{label}</Typography.Caption>
            </View>
            <Typography.LabelLarge styles={styles.numeric}>{money(amount, currency)}</Typography.LabelLarge>
          </View>
        ))}
      </View>
      {children}
      <View style={styles.foot}>
        <View style={styles.balance}>
          <Typography.BodyMedium styles={styles.text}>Balance</Typography.BodyMedium>
          <Typography.LabelLarge styles={styles.numeric}>{money(current.netMinor, currency)}</Typography.LabelLarge>
        </View>
        {balanceNote ? <Typography.Caption styles={styles.muted}>{balanceNote}</Typography.Caption> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, padding: 16, gap: 16, backgroundColor: colors.surfaceCard },
  text: { color: colors.textPrimary },
  muted: { color: colors.textMuted },
  numeric: { color: colors.textPrimary, fontVariant: ["tabular-nums"], flexShrink: 1 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  series: { flexGrow: 1 },
  seriesName: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderDefault, paddingTop: 12 },
  balance: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
});
