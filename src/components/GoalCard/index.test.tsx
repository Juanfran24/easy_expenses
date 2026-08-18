import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import { formatMoney } from "@/src/domain/money";
import { GoalProgress } from "@/src/features/goals";
import { SavingsGoal } from "@/src/models/SavingsGoal";
import { IconButton } from "../IconButton";
import StatusBadge from "../StatusBadge";
import GoalCard from "./index";

const goal: SavingsGoal = { id: "g1", name: "Viaje", targetAmountMinor: 100_000, currency: "COP", targetDate: new Date("2027-01-10"), icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 };
const progress: GoalProgress = { contributedMinor: 40_000, remainingMinor: 60_000, progressRatio: 0.4, isComplete: false };
const texts = (tree: ReturnType<typeof renderer.create>) => tree.root.findAllByType(Text).map((node) => node.props.children);

describe("GoalCard", () => {
  it("muestra progreso, restante y fecha", () => { let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<GoalCard goal={goal} progress={progress} />); }); expect(texts(tree)).toContain(`Aportado: ${formatMoney(40_000, "COP")} de ${formatMoney(100_000, "COP")}`); expect(texts(tree)).toContain(`Faltan: ${formatMoney(60_000, "COP")}`); expect(texts(tree).some((value) => typeof value === "string" && value.startsWith("Fecha objetivo:"))).toBe(true); act(() => tree.unmount()); });
  it.each([["paused", "Pausada", "neutral"], ["completed", "Completada", "positive"], ["archived", "Archivada", "neutral"]] as const)("muestra estado %s", (status, label, tone) => { let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<GoalCard goal={{ ...goal, status }} progress={progress} />); }); expect(tree.root.findByType(StatusBadge).props).toMatchObject({ label, tone }); act(() => tree.unmount()); });
  it("limita la barra visual y oculta restante al completar", () => { let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<GoalCard goal={goal} progress={{ contributedMinor: 120_000, remainingMinor: 0, progressRatio: 1.2, isComplete: true }} />); }); expect(tree.root.findAllByType(View).some((node) => Array.isArray(node.props.style) && node.props.style.some((style: { width?: string }) => style?.width === "100%"))).toBe(true); expect(texts(tree).some((value) => typeof value === "string" && value.startsWith("Faltan:"))).toBe(false); act(() => tree.unmount()); });
  it("ejecuta navegación y edición", () => { const onPress = jest.fn(); const onEditPress = jest.fn(); let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<GoalCard goal={goal} progress={progress} onPress={onPress} onEditPress={onEditPress} />); }); const touchable = tree.root.findByType(TouchableOpacity); expect(touchable.props.accessibilityLabel).toBe("Ver aportes de Viaje"); act(() => touchable.props.onPress()); act(() => tree.root.findByType(IconButton).props.onPress()); expect(onPress).toHaveBeenCalled(); expect(onEditPress).toHaveBeenCalled(); act(() => tree.unmount()); });
});
