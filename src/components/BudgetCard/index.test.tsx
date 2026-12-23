import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import { formatMoney } from "@/src/domain/money";
import { BudgetProgress } from "@/src/features/budgets";
import { IconButton } from "../IconButton";
import StatusBadge from "../StatusBadge";
import BudgetCard from "./index";

const baseProgress: BudgetProgress = {
  spentMinor: 500_000,
  remainingMinor: 500_000,
  progressRatio: 0.5,
  expectedPaceRatio: 0.4,
  projectedSpentMinor: 1_250_000,
  status: "healthy",
};

const allTexts = (tree: ReturnType<typeof renderer.create>) =>
  tree.root.findAllByType(Text).map((text) => text.props.children);

describe("BudgetCard", () => {
  it.each([
    ["healthy", 500_000, "Te quedan", "positive", "check-circle"],
    ["atRisk", 0, "Llegaste al límite", "warning", "warning"],
    ["exceeded", -200_000, "Te pasaste por", "negative", "error"],
  ] as const)(
    "el estado %s dice cuánto queda, con tono e icono",
    (status, remainingMinor, phrase, tone, icon) => {
      let tree!: ReturnType<typeof renderer.create>;
      act(() => {
        tree = renderer.create(
          <BudgetCard
            title="Alimentación"
            progress={{ ...baseProgress, status, remainingMinor }}
            limitMinor={1_000_000}
            currency="COP"
          />
        );
      });

      const label = remainingMinor ? `${phrase} ${formatMoney(Math.abs(remainingMinor), "COP")}` : phrase;
      const badge = tree.root.findByType(StatusBadge);
      expect(badge.props).toMatchObject({ label, tone, icon });
      expect(allTexts(tree)).toContain(label);
      act(() => tree.unmount());
    }
  );

  it("muestra porcentaje, límite, restante, ritmo y proyección con sus valores", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <BudgetCard
          title="Alimentación"
          progress={baseProgress}
          limitMinor={1_000_000}
          currency="COP"
        />
      );
    });

    const texts = allTexts(tree);
    expect(texts).toContain(`Llevas ${formatMoney(500_000, "COP")}`);
    expect(texts).toContain("50% del límite");
    expect(texts).toContain(
      `Límite: ${formatMoney(1_000_000, "COP")}`
    );
    expect(texts).toContain(
      `Ritmo esperado: 40% - Proyección: ${formatMoney(1_250_000, "COP")}`
    );
    act(() => tree.unmount());
  });

  it("al pasarse lo dice sin signo negativo y limita la barra visual a 100%", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <BudgetCard
          title="Total"
          progress={{
            ...baseProgress,
            spentMinor: 1_200_000,
            remainingMinor: -200_000,
            progressRatio: 1.2,
            status: "exceeded",
          }}
          limitMinor={1_000_000}
          currency="COP"
        />
      );
    });

    expect(allTexts(tree)).toContain(
      `Te pasaste por ${formatMoney(200_000, "COP")}`
    );
    const clampedFill = tree.root.findAllByType(View).find(
      (node) =>
        Array.isArray(node.props.style) &&
        node.props.style.some((style: { width?: string }) => style?.width === "100%")
    );
    expect(clampedFill).toBeDefined();
    expect(allTexts(tree)).toContain("120% del límite");
    act(() => tree.unmount());
  });

  it("tocar la tarjeta llama a onPress", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <BudgetCard
          title="Total"
          progress={baseProgress}
          limitMinor={1_000_000}
          currency="COP"
          onPress={onPress}
        />
      );
    });

    act(() => tree.root.findByType(TouchableOpacity).props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("tocar editar llama solo a onEditPress", () => {
    const onPress = jest.fn();
    const onEditPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <BudgetCard
          title="Alimentación"
          progress={baseProgress}
          limitMinor={1_000_000}
          currency="COP"
          onPress={onPress}
          onEditPress={onEditPress}
        />
      );
    });

    const editButton = tree.root.findByType(IconButton);
    expect(editButton.props.accessibilityLabel).toBe(
      "Editar presupuesto de Alimentación"
    );
    act(() => editButton.props.onPress());
    expect(onEditPress).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("sin onEditPress no renderiza el botón de editar", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <BudgetCard
          title="Total"
          progress={baseProgress}
          limitMinor={1_000_000}
          currency="COP"
        />
      );
    });

    expect(tree.root.findAllByType(IconButton)).toHaveLength(0);
    act(() => tree.unmount());
  });
});
