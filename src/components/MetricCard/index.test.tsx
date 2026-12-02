import React from "react";
import { Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import MetricCard from "./index";

describe("MetricCard", () => {
  it("muestra etiqueta, valor y delta como texto (nunca solo color)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <MetricCard
          label="Neto"
          value="$80.000"
          delta={{ label: "+$70.000 frente al mes anterior", tone: "positive" }}
        />
      );
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Neto");
    expect(texts).toContain("$80.000");
    expect(texts).toContain("+$70.000 frente al mes anterior");
    act(() => tree.unmount());
  });

  it("sin onPress no es interactivo pero agrupa etiqueta+valor+delta en un solo nodo accesible", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <MetricCard label="Ingresos" value="$100.000" />
      );
    });

    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    const accessible = tree.root.findByProps({ accessibilityLabel: "Ingresos, $100.000" });
    expect(accessible).toBeTruthy();
    act(() => tree.unmount());
  });

  it("con onPress es accesible como botón con la alternativa textual completa", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <MetricCard
          label="Mercado"
          value="$180.000"
          delta={{ label: "20% sobre el ritmo", tone: "warning" }}
          periodLabel="Agosto 2026"
          onPress={onPress}
        />
      );
    });

    const button = tree.root.findByType(TouchableOpacity);
    expect(button.props.accessibilityRole).toBe("button");
    expect(button.props.accessibilityLabel).toBe(
      "Mercado, $180.000, 20% sobre el ritmo, Agosto 2026"
    );
    act(() => button.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
