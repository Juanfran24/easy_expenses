import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Typography from "@/src/components/Typography";
import { CurrencyCode, describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { ReportTrendPoint } from "@/src/features/reports/buildReportSummary";
import { useTheme } from "@/src/shared/theme/ThemeProvider";
import { darkTheme } from "@/src/shared/theme/semantic";
import { monthLabel } from "./monthLabel";

const PLOT_HEIGHT = 96;

interface ReportTrendChartProps {
  data: ReportTrendPoint[];
  currency: CurrencyCode;
  selectedKey: string;
  onMonthPress: (point: ReportTrendPoint) => void;
}

/**
 * Income and expense side by side on one shared scale. The bars carry no figures:
 * choosing a month writes its amounts in the card, and each label reads them aloud.
 */
export function ReportTrendChart({ data, currency, selectedKey, onMonthPress }: ReportTrendChartProps) {
  const money = useMoneyFormat();
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  // With large text the months do not fit: keep the chosen one in view.
  const scroll = useRef<ScrollView>(null);
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const selectedIndex = data.findIndex(({ periodKey }) => periodKey === selectedKey);
  useEffect(() => {
    if (!viewport || content <= viewport || selectedIndex < 0) return;
    const width = content / data.length;
    scroll.current?.scrollTo({ x: Math.max(0, (selectedIndex + 0.5) * width - viewport / 2), animated: false });
  }, [viewport, content, selectedIndex, data.length]);
  const highest = Math.max(1, ...data.flatMap((point) => [point.incomeMinor, point.expenseMinor]));

  return (
    <ScrollView ref={scroll} onLayout={({ nativeEvent }) => setViewport(nativeEvent.layout.width)} onContentSizeChange={setContent} horizontal showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.track}>
      <View style={[styles.plot, { minWidth: data.length * 48 * Math.max(1, fontScale) }]}>
        <View style={[styles.baseline, { backgroundColor: colors.textMuted }]} pointerEvents="none" importantForAccessibility="no" />
        {data.map((point) => {
          const selected = point.periodKey === selectedKey;
          return (
            <Pressable
              key={point.periodKey}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityHint="Muestra el reporte de este mes"
              accessibilityLabel={describeMaskedMoney(`${monthLabel(point.periodKey)}, Ingresos: ${money(point.incomeMinor, currency)}, Gastos: ${money(point.expenseMinor, currency)}`)}
              onPress={() => onMonthPress(point)}
              style={({ pressed }) => [styles.month, selected && styles.selected, pressed && styles.pressed]}
            >
              <View style={[styles.bars, !selected && styles.dimmed]} importantForAccessibility="no-hide-descendants">
                {([["income", point.incomeMinor, colors.incomeFill], ["expense", point.expenseMinor, colors.expenseFill]] as const).map(([key, amount, tint]) => (
                  <View
                    key={key}
                    testID={`bar-${point.periodKey}-${key}`}
                    style={[styles.bar, { height: Math.max(0, amount) / highest * PLOT_HEIGHT, backgroundColor: tint }]}
                  />
                ))}
              </View>
              <Typography.Micro styles={[styles.label, { color: selected ? colors.brandPrimary : colors.textMuted }]}>{point.label}</Typography.Micro>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

export default ReportTrendChart;

const styles = StyleSheet.create({
  track: { flexGrow: 1 },
  plot: { flex: 1, flexDirection: "row" },
  baseline: { position: "absolute", left: 0, right: 0, top: 8 + PLOT_HEIGHT, height: 1 },
  month: { minWidth: 48, flex: 1, borderRadius: 12, paddingTop: 8, alignItems: "center" },
  selected: { backgroundColor: darkTheme.colors.surfaceElevated },
  bars: { height: PLOT_HEIGHT, flexDirection: "row", alignItems: "flex-end", gap: 2 },
  // The red still reaches 3:1 on the card.
  dimmed: { opacity: 0.85 },
  bar: { width: 13, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  label: { paddingTop: 8, paddingBottom: 6, textAlign: "center" },
  pressed: { opacity: 0.65 },
});
