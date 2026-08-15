// U-04.2 — IconButton nuevo (anexo §6.1/§5.4): área táctil 48×48 dp aunque
// el glifo sea de 20 o 24, y accessibilityLabel obligatorio (icon-only).

import React from "react";
import { Pressable } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import renderer, { act } from "react-test-renderer";
import { IconButton } from "./index";
import { color } from "@/src/shared/theme/colors";

const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ??
  Pressable;

describe("IconButton", () => {
  it("el área táctil es 48x48 dp aunque el glifo sea de 20", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <IconButton name="close" size={20} accessibilityLabel="Cerrar" />
      );
    });
    const pressable = tree.root.findAllByType(PressableType)[0];
    const style = (pressable.props.style as (s: { pressed: boolean }) => object)({ pressed: false });
    expect(style).toContainEqual(expect.objectContaining({ width: 48, height: 48 }));

    const icon = tree.root.findByType(MaterialIcons);
    expect(icon.props.size).toBe(20);
    act(() => tree.unmount());
  });

  it("llama a onPress al presionar", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <IconButton name="close" onPress={onPress} accessibilityLabel="Cerrar" />
      );
    });
    act(() => {
      tree.root.findAllByType(PressableType)[0].props.onPress({});
    });
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("disabled bloquea el Pressable y atenúa el ícono", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <IconButton name="close" disabled accessibilityLabel="Cerrar" />
      );
    });
    const pressable = tree.root.findAllByType(PressableType)[0];
    expect(pressable.props.disabled).toBe(true);
    expect(pressable.props.accessibilityState).toMatchObject({ disabled: true });

    const icon = tree.root.findByType(MaterialIcons);
    expect(icon.props.color).toBe(color.textMuted);
    act(() => tree.unmount());
  });

  it("expone accessibilityLabel y accessibilityHint", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <IconButton
          name="delete"
          accessibilityLabel="Eliminar cuenta"
          accessibilityHint="Borra la cuenta de forma permanente"
        />
      );
    });
    const pressable = tree.root.findAllByType(PressableType)[0];
    expect(pressable.props.accessibilityRole).toBe("button");
    expect(pressable.props.accessibilityLabel).toBe("Eliminar cuenta");
    expect(pressable.props.accessibilityHint).toBe("Borra la cuenta de forma permanente");
    act(() => tree.unmount());
  });

  it("usa color.textPrimary por defecto y respeta un color explícito", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<IconButton name="close" accessibilityLabel="Cerrar" />);
    });
    expect(tree.root.findByType(MaterialIcons).props.color).toBe(color.textPrimary);
    act(() => tree.unmount());

    act(() => {
      tree = renderer.create(
        <IconButton name="close" color={color.negative} accessibilityLabel="Cerrar" />
      );
    });
    expect(tree.root.findByType(MaterialIcons).props.color).toBe(color.negative);
    act(() => tree.unmount());
  });
});
