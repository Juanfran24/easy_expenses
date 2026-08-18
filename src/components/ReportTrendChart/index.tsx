import React from "react";
import { StyleSheet, View } from "react-native";
import { LineChart } from "react-native-gifted-charts";
import Typography from "@/src/components/Typography";
import { CurrencyCode, formatMoney } from "@/src/domain/money";
import { ReportTrendPoint } from "@/src/features/reports/buildReportSummary";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";

interface ReportTrendChartProps {
  data: ReportTrendPoint[];
  currency: CurrencyCode;
  onMonthPress?: (point: ReportTrendPoint) => void;
}

const LEGEND = [
  { label: "Ingresos", color: color.positive },
  { label: "Gastos", color: color.negative },
  { label: "Neto", color: color.brand },
];

export const ReportTrendChart = ({
  data,
  currency,
  onMonthPress,
}: ReportTrendChartProps) => {
  const incomeData = data.map((point) => ({
    value: point.incomeMinor,
    label: point.label,
    onPress: onMonthPress ? () => onMonthPress(point) : undefined,
  }));
  const expenseData = data.map((point) => ({
    value: point.expenseMinor,
    onPress: onMonthPress ? () => onMonthPress(point) : undefined,
  }));
  const netData = data.map((point) => ({
    value: point.netMinor,
    onPress: onMonthPress ? () => onMonthPress(point) : undefined,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.legend} accessible accessibilityLabel="Series: Ingresos, Gastos y Neto">
        {LEGEND.map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: item.color }]} />
            <Typography.Caption>{item.label}</Typography.Caption>
          </View>
        ))}
      </View>
      <View
        accessible
        accessibilityLabel="Gráfico de tendencia mensual de Ingresos, Gastos y Neto"
      >
        <LineChart
          data={incomeData}
          data2={expenseData}
          data3={netData}
          color={color.positive}
          color2={color.negative}
          color3={color.brand}
          dataPointsColor={color.positive}
          dataPointsColor2={color.negative}
          dataPointsColor3={color.brand}
          thickness={2}
          thickness2={2}
          thickness3={2}
          height={220}
          adjustToWidth
          initialSpacing={spacing[8]}
          endSpacing={spacing[8]}
          rulesColor={color.border}
          xAxisColor={color.border}
          yAxisColor={color.border}
          xAxisLabelTextStyle={styles.axisLabel}
          yAxisTextStyle={styles.axisLabel}
          noOfSections={4}
        />
      </View>
      <View style={styles.summaryList}>
        {data.map((point) => (
          <Typography.BodyMedium key={point.periodKey}>
            {`${point.label}: Ingresos ${formatMoney(
              point.incomeMinor,
              currency
            )} · Gastos ${formatMoney(point.expenseMinor, currency)} · Neto ${formatMoney(
              point.netMinor,
              currency
            )}`}
          </Typography.BodyMedium>
        ))}
      </View>
    </View>
  );
};

export default ReportTrendChart;

const styles = StyleSheet.create({
  container: {
    gap: spacing[16],
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[16],
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[8],
  },
  legendDot: {
    width: spacing[12],
    height: spacing[12],
    borderRadius: spacing[8],
  },
  axisLabel: {
    color: color.textMuted,
    fontFamily: "Sora_Regular",
    fontSize: 11,
  },
  summaryList: {
    gap: spacing[8],
  },
});
