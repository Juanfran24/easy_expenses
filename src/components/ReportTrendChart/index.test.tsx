import React from "react";
import { StyleSheet, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import Typography from "@/src/components/Typography";
import type { ReportTrendPoint } from "@/src/features/reports/buildReportSummary";
import { darkTheme, lightTheme } from "@/src/shared/theme/semantic";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import ReportTrendChart, { type ReportMetric } from "./index";

const data: ReportTrendPoint[] = [
  { periodKey: "2026-06", label: "Jun", incomeMinor: 100, expenseMinor: 50, netMinor: 50 },
  { periodKey: "2026-07", label: "Jul", incomeMinor: -25, expenseMinor: 25, netMinor: -50 },
  { periodKey: "2026-08", label: "Ago", incomeMinor: 0, expenseMinor: 0, netMinor: 0 },
];

it.each([darkTheme, lightTheme])("mantiene la semántica de barras y leyenda con el tema $mode", ({ mode, colors }) => {
  const onMonthPress = jest.fn();
  const chart = (metric: ReportMetric) => (
    <ThemeProvider initialMode={mode}>
      <ReportTrendChart data={data} currency="COP" metric={metric} selectedKey="2026-07" onMonthPress={onMonthPress} />
    </ThemeProvider>
  );
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(chart("compare")); });

  const bar = (periodKey: string, key: string) => tree.root.findAllByType(View).find(
    ({ props }) => props.testID === `bar-${periodKey}-${key}`
  );
  const barStyle = (periodKey: string, key: string) => StyleSheet.flatten(bar(periodKey, key)?.props.style);
  const legend = () => tree.root.findAllByType(Typography.LabelMedium);

  expect(legend().map(({ props }) => props.children)).toEqual(["Ingresos", "Gastos"]);
  expect(legend().map(({ parent }) =>
    StyleSheet.flatten(parent!.findByType(View).props.style).backgroundColor
  )).toEqual([colors.income, colors.expense]);
  expect(barStyle("2026-06", "income").backgroundColor).toBe(colors.income);
  expect(barStyle("2026-06", "expense").backgroundColor).toBe(colors.expense);
  expect(barStyle("2026-07", "income").backgroundColor).toBe(colors.income);
  expect(bar("2026-08", "income")).toBeUndefined();
  expect(bar("2026-08", "expense")).toBeUndefined();

  const selected = tree.root.find(({ props }) => props.accessibilityState?.selected && typeof props.onPress === "function");
  expect(selected.props.accessibilityLabel).toMatch(/Ingresos: .+, Gastos: /);
  act(() => selected.props.onPress());
  expect(onMonthPress).toHaveBeenCalledWith(data[1]);

  act(() => tree.update(chart("income")));
  expect(legend()).toHaveLength(0);
  expect(barStyle("2026-07", "income").backgroundColor).toBe(colors.income);
  expect(bar("2026-06", "expense")).toBeUndefined();

  act(() => tree.update(chart("expense")));
  expect(legend()).toHaveLength(0);
  expect(barStyle("2026-06", "expense").backgroundColor).toBe(colors.expense);
  expect(bar("2026-06", "income")).toBeUndefined();

  act(() => tree.update(chart("net")));
  expect(barStyle("2026-06", "net")).toMatchObject({ backgroundColor: colors.income, top: 0, height: 63 });
  expect(barStyle("2026-07", "net")).toMatchObject({ backgroundColor: colors.expense, top: 63, height: 63 });
  expect(bar("2026-08", "net")).toBeUndefined();
  act(() => tree.unmount());
});
