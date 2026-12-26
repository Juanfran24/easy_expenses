import React from "react";
import { Pressable, Text, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import { formatMoney } from "@/src/domain/money";
import { GoalProgress } from "@/src/features/goals";
import { SavingsGoal } from "@/src/models/SavingsGoal";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { IconButton } from "../IconButton";
import StatusBadge from "../StatusBadge";
import GoalCard from "./index";

const goal: SavingsGoal = { id: "g1", name: "Viaje", targetAmountMinor: 100_000, currency: "COP", targetDate: new Date("2027-01-10"), icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 };
const progress: GoalProgress = { contributedMinor: 40_000, remainingMinor: 60_000, progressRatio: 0.4, isComplete: false };
const texts = (tree: ReturnType<typeof renderer.create>) => tree.root.findAllByType(Text).map((node) => node.props.children);
const renderCard = (props: Partial<React.ComponentProps<typeof GoalCard>> = {}) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<ThemeProvider><GoalCard goal={goal} progress={progress} onPress={jest.fn()} {...props} /></ThemeProvider>); });
  return tree;
};
const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

describe("GoalCard", () => {
  it("muestra cuánto llevas, qué falta y la fecha", () => {
    const tree = renderCard({ goal: { ...goal, targetDate: new Date(2020, 0, 10) } });
    expect(texts(tree)).toEqual(expect.arrayContaining([
      formatMoney(40_000, "COP"), `de ${formatMoney(100_000, "COP")}`, "40 %", `Faltan ${formatMoney(60_000, "COP")}`,
      expect.stringMatching(/^Para el /),
    ]));
    act(() => tree.unmount());
  });
  it("con una fecha lejana dice cuánto apartar al mes, salvo si está en pausa", () => {
    const now = new Date();
    const targetDate = new Date(now.getFullYear(), now.getMonth() + 6, 28);
    for (const [status, shown] of [["active", true], ["paused", false]] as const) {
      const tree = renderCard({ goal: { ...goal, status, targetDate } });
      expect(texts(tree).some((text) => / · unos .+ al mes$/.test(String(text)))).toBe(shown);
      act(() => tree.unmount());
    }
  });
  it.each([[0, false, "0 %"], [0.001, false, "1 %"], [0.999, false, "99 %"], [1, true, "100 %"]])("con %s de avance escribe un porcentaje honesto", (progressRatio, isComplete, expected) => {
    const tree = renderCard({ progress: { ...progress, progressRatio, isComplete } });
    expect(texts(tree)).toContain(expected);
    act(() => tree.unmount());
  });
  it.each([["paused", "Pausada", "neutral"], ["completed", "Completada", "positive"], ["archived", "Archivada", "neutral"]] as const)("muestra estado %s", (status, label, tone) => { const tree = renderCard({ goal: { ...goal, status } }); expect(tree.root.findByType(StatusBadge).props).toMatchObject({ label, tone }); act(() => tree.unmount()); });
  it("limita la barra visual y oculta restante al completar", () => { const tree = renderCard({ progress: { contributedMinor: 120_000, remainingMinor: 0, progressRatio: 1.2, isComplete: true } }); expect(tree.root.findAllByType(View).some((node) => Array.isArray(node.props.style) && node.props.style.some((style: { width?: string }) => style?.width === "100%"))).toBe(true); expect(texts(tree).some((value) => typeof value === "string" && value.startsWith("Faltan"))).toBe(false); act(() => tree.unmount()); });

  it("ofrece el botón de aportes y un control de edición separado", () => {
    const onPress = jest.fn();
    const onEditPress = jest.fn();
    const tree = renderCard({ onPress, onEditPress });
    const label = "Aportar a Viaje";
    const action = tree.root.findAllByType(PressableType).find(({ props }) => props.accessibilityLabel === label)!;
    expect(action.props.accessibilityRole).toBe("button");
    expect(texts(tree)).toContain("Aportar");
    act(() => action.props.onPress());
    const edit = tree.root.findByType(IconButton);
    expect(edit.props.accessibilityLabel).toBe("Editar meta Viaje");
    act(() => edit.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onEditPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("ofrece al viewer solo el botón de consulta de aportes", () => {
    const onPress = jest.fn();
    const tree = renderCard({ onPress, readOnly: true });
    expect(tree.root.findAllByType(IconButton)).toHaveLength(0);
    const action = tree.root.findByType(PressableType);
    expect(action.props).toMatchObject({ accessibilityRole: "button", accessibilityLabel: "Ver aportes de Viaje" });
    expect(texts(tree)).toContain("Ver aportes");
    act(() => action.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
