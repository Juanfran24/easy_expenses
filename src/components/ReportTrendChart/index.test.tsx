import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import renderer, { act } from "react-test-renderer";
import type { ReportTrendPoint } from "@/src/features/reports/buildReportSummary";
import { darkTheme, lightTheme } from "@/src/shared/theme/semantic";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import ReportTrendChart from "./index";

const data: ReportTrendPoint[] = [
  { periodKey: "2026-06", label: "Jun.", incomeMinor: 100, expenseMinor: 50, netMinor: 50 },
  { periodKey: "2026-07", label: "Jul.", incomeMinor: 25, expenseMinor: 0, netMinor: 25 },
];

it.each([darkTheme, lightTheme])("dibuja ingresos y gastos en la misma escala y permite elegir el mes, tema $mode", ({ mode, colors }) => {
  const onMonthPress = jest.fn();
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ThemeProvider initialMode={mode}>
        <ReportTrendChart data={data} currency="COP" selectedKey="2026-07" onMonthPress={onMonthPress} />
      </ThemeProvider>,
    );
  });
  const bar = (id: string) => StyleSheet.flatten(tree.root.findAllByProps({ testID: `bar-${id}` })[0].props.style);
  expect(bar("2026-06-income")).toMatchObject({ backgroundColor: colors.incomeFill, height: 96 });
  expect(bar("2026-06-expense")).toMatchObject({ backgroundColor: colors.expenseFill, height: 48 });
  expect(bar("2026-07-income").height).toBe(24);
  expect(bar("2026-07-expense").height).toBe(0);

  const selected = tree.root.find(({ props }) => props.accessibilityState?.selected && typeof props.onPress === "function");
  expect(selected.props.accessibilityLabel).toMatch(/^Julio de 2026, Ingresos: .+, Gastos: /);
  act(() => selected.props.onPress());
  expect(onMonthPress).toHaveBeenCalledWith(data[1]);
  act(() => tree.unmount());
});

it("si los meses no caben, muestra el elegido", () => {
  const scrollTo = jest.spyOn(ScrollView.prototype as any, "scrollTo").mockImplementation(() => undefined);
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ThemeProvider initialMode="dark">
        <ReportTrendChart data={data} currency="COP" selectedKey="2026-07" onMonthPress={jest.fn()} />
      </ThemeProvider>,
    );
  });
  const { onLayout, onContentSizeChange } = tree.root.findByType(ScrollView).props;
  act(() => { onLayout({ nativeEvent: { layout: { width: 200 } } }); onContentSizeChange(200, 130); });
  expect(scrollTo).not.toHaveBeenCalled();
  act(() => onContentSizeChange(400, 130));
  expect(scrollTo).toHaveBeenCalledWith({ x: 200, animated: false });
  act(() => tree.unmount());
  scrollTo.mockRestore();
});
