import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { FilterChip } from "./index";

// Desde RN 0.81, `Pressable` es `React.memo(...)` — ver AppButton/index.test.tsx.
const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

describe("FilterChip", () => {
  it("muestra el contador junto a la etiqueta cuando se recibe count", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<FilterChip label="Archivadas" selected={false} count={3} onPress={jest.fn()} />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Archivadas (3)");
    act(() => tree.unmount());
  });

  it("sin count, muestra solo la etiqueta", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<FilterChip label="Archivadas" selected={false} onPress={jest.fn()} />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Archivadas");
    act(() => tree.unmount());
  });

  it("tocar el chip llama a onPress", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<FilterChip label="Archivadas" selected={false} onPress={onPress} />);
    });

    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("seleccionado con onClear muestra un botón para quitar el filtro sin disparar onPress", () => {
    const onPress = jest.fn();
    const onClear = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <FilterChip label="Archivadas" selected count={2} onPress={onPress} onClear={onClear} />
      );
    });

    const clearButton = tree.root.find(
      (node) =>
        node.type === PressableType &&
        typeof node.props.accessibilityLabel === "string" &&
        node.props.accessibilityLabel.startsWith("Quitar filtro")
    );
    act(() => clearButton.props.onPress());

    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it.each([
    ["default", 36],
    ["subtle", 48],
  ] as const)("el chip %s y su botón de quitar se tocan en 48 dp sin salirse del chip", (appearance, height) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<FilterChip label="Archivadas" selected appearance={appearance} onPress={jest.fn()} onClear={jest.fn()} />);
    });

    const [chip, clear] = tree.root.findAll(({ type, props }) => typeof type === "string" && props.accessibilityRole === "button");
    const { minHeight, paddingHorizontal } = StyleSheet.flatten(chip.props.style);
    const chipSlop = chip.props.hitSlop?.top ?? 0;
    expect(minHeight).toBe(height);
    expect(minHeight + 2 * chipSlop).toBeGreaterThanOrEqual(48);
    // Chips are 8 dp apart: the added area stays in the gap.
    expect(chipSlop).toBeLessThan(8);

    const icon = 16;
    const { top, bottom, left, right } = clear.props.hitSlop;
    expect(icon + top + bottom).toBeGreaterThanOrEqual(48);
    expect(icon + left + right).toBeGreaterThanOrEqual(48);
    expect(right).toBeLessThanOrEqual(paddingHorizontal);
    act(() => tree.unmount());
  });

  it("seleccionado sin onClear no muestra botón de quitar filtro", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<FilterChip label="Archivadas" selected count={2} onPress={jest.fn()} />);
    });

    const clearButtons = tree.root.findAll(
      (node) =>
        node.type === PressableType &&
        typeof node.props.accessibilityLabel === "string" &&
        node.props.accessibilityLabel.startsWith("Quitar filtro")
    );
    expect(clearButtons).toHaveLength(0);
    act(() => tree.unmount());
  });
});
