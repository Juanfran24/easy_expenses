import React from "react";
import { StyleSheet, Text, View } from "react-native";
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
  expect(income).toContainEqual(expect.objectContaining({ backgroundColor: colors.incomeFill, width: "75%" }));
  expect(income).toContainEqual(expect.objectContaining({ backgroundColor: colors.textPrimary, left: "100%" }));

  const expense = rowStyles("Gastos");
  expect(expense).toContainEqual(expect.objectContaining({ backgroundColor: colors.expenseFill, width: "50%" }));
  expect(expense).toContainEqual(expect.objectContaining({ backgroundColor: colors.textPrimary, left: "25%" }));

  act(() => tree.update(overview(0, 50)));
  expect(rowStyles("Ingresos")).toContainEqual(expect.objectContaining({ backgroundColor: colors.incomeFill, width: "0%" }));
  act(() => tree.unmount());
});

it.each([
  [40, "Lo que te quedó", "40 %"],
  [0, "Lo que te quedó", "0 %"],
  [-30, "Gastaste de más", "30 %"],
])("dice en palabras qué parte del ingreso quedó (%s)", (savingsRate, label, value) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ThemeProvider initialMode="dark">
        <FlowOverview income={100} expense={100 - savingsRate} previousIncome={0} previousExpense={0} net={savingsRate} savingsRate={savingsRate} deltaLabel="" currency="COP" periodSelector={null} />
      </ThemeProvider>
    );
  });
  const copy = tree.root.findAllByType(Text).map(({ props }) => [props.children].flat().join(""));
  expect(copy).toEqual(expect.arrayContaining([label, value]));
  act(() => tree.unmount());
});
