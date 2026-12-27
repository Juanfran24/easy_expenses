import React from "react";
import { Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { MaterialIcons } from "@expo/vector-icons";
import AttentionCard from "./index";

describe("AttentionCard", () => {
  it("muestra título, descripción y CTA como texto explícito (nunca solo una flecha muda)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AttentionCard
          tone="warning"
          title="Tienes 1 obligación por $100.000 antes del martes."
          ctaLabel="Ver obligaciones"
        />
      );
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Tienes 1 obligación por $100.000 antes del martes.");
    expect(texts).toContain("Ver obligaciones");
    act(() => tree.unmount());
  });

  it.each([
    ["positive", "check-circle"],
    ["negative", "error"],
    ["warning", "warning"],
    ["neutral", "info"],
  ] as const)("tono %s usa icono %s además del color (nunca solo color)", (tone, icon) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AttentionCard tone={tone} title="Aviso" />);
    });

    const icons = tree.root.findAllByType(MaterialIcons);
    expect(icons[0].props.name).toBe(icon);
    act(() => tree.unmount());
  });

  it("con onPress es accesible como botón con título+descripción agrupados", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AttentionCard
          tone="neutral"
          title="El gasto variable bajó 12% frente al mes anterior."
          description="Categoría Mercado"
          onPress={onPress}
        />
      );
    });

    const button = tree.root.findByType(TouchableOpacity);
    expect(button.props.accessibilityRole).toBe("button");
    expect(button.props.accessibilityLabel).toBe(
      "El gasto variable bajó 12% frente al mes anterior.. Categoría Mercado"
    );
    act(() => button.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("sin onPress no renderiza TouchableOpacity", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AttentionCard tone="negative" title="Vencido" />);
    });

    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    act(() => tree.unmount());
  });
});
