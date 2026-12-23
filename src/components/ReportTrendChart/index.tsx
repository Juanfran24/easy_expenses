import React from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Typography from "@/src/components/Typography";
import { CurrencyCode, describeMaskedMoney, getCurrencyExponent } from "@/src/domain/money";
import { useAmountsHidden, useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { ReportTrendPoint } from "@/src/features/reports/buildReportSummary";
import { darkTheme } from "@/src/shared/theme/semantic";
import { useTheme } from "@/src/shared/theme/ThemeProvider";
import { monthLabel } from "./monthLabel";

export type ReportMetric = "compare" | "expense" | "income" | "net";
export const reportMetricLabels = { compare: "Comparar", expense: "Gastos", income: "Ingresos", net: "Balance" } as const;
const metricKeys = { expense: "expenseMinor", income: "incomeMinor", net: "netMinor" } as const;
const compareSeries = ["income", "expense"] as const;
const { colors } = darkTheme;

interface ReportTrendChartProps {
  data: ReportTrendPoint[];
  currency: CurrencyCode;
  metric: ReportMetric;
  selectedKey: string;
  onMonthPress: (point: ReportTrendPoint) => void;
}

// Months share the same scale; a signed balance starts at zero in either direction.
export function ReportTrendChart({ data, currency, metric, selectedKey, onMonthPress }: ReportTrendChartProps) {
  const money = useMoneyFormat();
  const amountsHidden = useAmountsHidden();
  const seriesColors = useTheme().colors;
  const { fontScale } = useWindowDimensions();
  const series = metric === "compare" ? compareSeries : [metric] as const;
  const values = data.flatMap((point) => series.map((key) => point[metricKeys[key]]));
  const upper = Math.max(0, ...values);
  const lower = Math.min(0, ...values);
  const range = upper - lower;
  const plotHeight = range ? 126 : 32;
  const y = (value: number) => range ? (upper - value) / range * plotHeight : plotHeight;
  const compact = new Intl.NumberFormat("es-CO", { notation: "compact", maximumFractionDigits: 1 });
  const axisLabel = (value: number) => compact.format(value / 10 ** getCurrencyExponent(currency));

  return (
    <View style={styles.container}>
      <View style={styles.guide}>
        <Typography.Caption styles={styles.muted}>{data.length} meses · Toca un mes</Typography.Caption>
        {range && !amountsHidden ? (
          <Typography.Caption styles={styles.muted}>{axisLabel(lower)} a {axisLabel(upper)} {currency}</Typography.Caption>
        ) : null}
      </View>
      {metric === "compare" ? (
        <View style={styles.legend}>
          {compareSeries.map((key) => (
            <View key={key} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: seriesColors[key] }]} />
              <Typography.LabelMedium>{reportMetricLabels[key]}</Typography.LabelMedium>
            </View>
          ))}
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.track}>
        <View style={[styles.plot, { minWidth: data.length * 48 * Math.max(1, fontScale) }]}>
          <View style={[styles.grid, { height: plotHeight }]} pointerEvents="none" importantForAccessibility="no-hide-descendants">
            <View style={[styles.gridLine, { top: 0 }]} />
            <View style={[styles.gridLine, { top: plotHeight / 2 }]} />
            <View style={[styles.zeroLine, { top: y(0) }]} />
          </View>
          {data.map((point) => {
            const selected = point.periodKey === selectedKey;
            return (
              <Pressable
                key={point.periodKey}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityHint="Actualiza el reporte de este mes"
                accessibilityLabel={describeMaskedMoney(`${monthLabel(point.periodKey)}, ${series.map((key) => `${reportMetricLabels[key]}: ${money(point[metricKeys[key]], currency)}`).join(", ")}`)}
                onPress={() => onMonthPress(point)}
                style={({ pressed }) => [styles.month, selected && styles.selected, pressed && styles.pressed]}
              >
                <View style={[styles.barLane, { height: plotHeight }]} importantForAccessibility="no-hide-descendants">
                  {series.map((key) => {
                    const amount = point[metricKeys[key]];
                    return amount !== 0 ? <View key={key} testID={`bar-${point.periodKey}-${key}`} style={[
                      styles.bar,
                      {
                        top: Math.min(y(0), y(amount)),
                        height: Math.abs(y(amount) - y(0)),
                        width: metric === "compare" ? "26%" : "38%",
                        backgroundColor: key === "net"
                          ? (amount < 0 ? seriesColors.expense : seriesColors.income)
                          : seriesColors[key],
                      },
                    ]} /> : metric === "compare" ? <View key={key} style={{ width: "26%", maxWidth: 32 }} /> : null;
                  })}
                </View>
                <View style={styles.monthLabel}>
                  <Typography.Caption styles={selected ? styles.activeLabel : styles.muted}>{point.label}</Typography.Caption>
                  <View style={[styles.indicator, selected && styles.activeIndicator]} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

export default ReportTrendChart;

const styles = StyleSheet.create({
  container: { gap: 8 },
  guide: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  track: { flexGrow: 1 },
  plot: { flex: 1, flexDirection: "row", paddingTop: 8 },
  grid: { position: "absolute", left: 0, right: 0, top: 8 },
  gridLine: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.borderDefault },
  zeroLine: { position: "absolute", left: 0, right: 0, height: 1, backgroundColor: colors.textMuted },
  month: { minWidth: 48, flex: 1, borderRadius: 12, alignItems: "center" },
  selected: { backgroundColor: colors.surfaceElevated },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { height: 10, width: 10, borderRadius: 3 },
  barLane: { alignItems: "flex-start", justifyContent: "center", flexDirection: "row", gap: 2, width: "100%" },
  bar: { maxWidth: 32, borderRadius: 4 },
  monthLabel: { minHeight: 48, justifyContent: "center", alignItems: "center", gap: 4 },
  muted: { color: colors.textMuted },
  activeLabel: { color: colors.brandText },
  indicator: { width: 12, height: 2, borderRadius: 1 },
  activeIndicator: { backgroundColor: colors.brandPrimary },
  pressed: { opacity: 0.65 },
});
