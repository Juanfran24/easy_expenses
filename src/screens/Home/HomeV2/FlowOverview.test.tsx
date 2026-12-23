import React from "react";
import { StyleSheet, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import { darkTheme, lightTheme } from "@/src/shared/theme/semantic";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { FlowOverview } from "./FlowOverview";

it.each([darkTheme, lightTheme])("usa los colores del tema $mode sin alterar la escala ni el cero", ({ mode, colors }) => {
  const overview = (income: number, expense: number) => (
    <ThemeProvider initialMode={mode}>
      <FlowOverview
        income={income}
        expense={expense}
        previousIncome={100}
        previousExpense={25}
        net={income - expense}
        savingsRate={null}
        deltaLabel=""
        currency="COP"
        periodSelector={null}
      />
    </ThemeProvider>
  );
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(overview(75, 50)); });

  const rowStyles = (label: string) => {
    const row = tree.root.findAllByType(View).find(
      ({ props }) => props.accessibilityLabel?.startsWith(`${label}:`)
    )!;
    expect(row.props.accessibilityLabel).toContain("mes anterior:");
    return row.findAllByType(View).map(({ props }) => StyleSheet.flatten(props.style));
  };

  const income = rowStyles("Ingresos");
  expect(income).toContainEqual(expect.objectContaining({ backgroundColor: colors.income, width: "75%" }));
  expect(income).toContainEqual(expect.objectContaining({ backgroundColor: colors.textPrimary, left: "100%" }));

  const expense = rowStyles("Gastos");
  expect(expense).toContainEqual(expect.objectContaining({ backgroundColor: colors.expenseFill, width: "50%" }));
  expect(expense).toContainEqual(expect.objectContaining({ backgroundColor: colors.textPrimary, left: "25%" }));

  act(() => tree.update(overview(0, 50)));
  expect(rowStyles("Ingresos")).toContainEqual(expect.objectContaining({ backgroundColor: colors.income, width: "0%" }));
  act(() => tree.unmount());
});
