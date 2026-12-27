// U-04.2 — AppButton migrado de Animated.Value a Pressable (anexo §6.4).
// Variantes primary/secondary/text/destructive; loading bloquea onPress
// (doble tap) y muestra progreso visible en el CTA (anexo §6.1/§6.3).

import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "./index";
import { color } from "@/src/shared/theme/colors";

// Desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom — ver
// AppButton/index.test.tsx previo a U-04.2 para el detalle completo de por
// qué `findAllByType(Pressable)` necesita el `.type` interno.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ??
  Pressable;

const findPressable = (tree: ReturnType<typeof renderer.create>) =>
  tree.root.findAllByType(PressableType)[0];

// `style`/`children` de Pressable son render-props: en el árbol de test
// siguen siendo funciones sin resolver. Se invocan directo con el estado
// `pressed` que se quiere inspeccionar — no hay gesto real que simular.
const resolveStyle = (
  tree: ReturnType<typeof renderer.create>,
  pressed: boolean
): ViewStyle =>
  StyleSheet.flatten(
    (findPressable(tree).props.style as (s: { pressed: boolean }) => ViewStyle)({ pressed })
  );

const resolveChildrenColor = (
  tree: ReturnType<typeof renderer.create>,
  pressed: boolean
) => {
  const children = findPressable(tree).props.children;
  const node =
    typeof children === "function" ? (children as (s: { pressed: boolean }) => React.ReactElement)({ pressed }) : children;
  let nested!: ReturnType<typeof renderer.create>;
  act(() => {
    nested = renderer.create(node as React.ReactElement);
  });
  const text = nested.root.findByType(Text);
  const textColor = StyleSheet.flatten(text.props.style).color;
  act(() => nested.unmount());
  return textColor;
};

describe("AppButton", () => {
  it("renderiza el título", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Guardar" />);
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Guardar")).toBe(true);
    act(() => tree.unmount());
  });

  it("primary es la variante por defecto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Guardar" />);
    });
    expect(resolveStyle(tree, false)).toMatchObject({ backgroundColor: color.brand });
    act(() => tree.unmount());
  });

  it("llama a onPress al presionar", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Guardar" onPress={onPress} />);
    });
    act(() => findPressable(tree).props.onPress({}));
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("no llama a onPress cuando disabled es true", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Guardar" onPress={onPress} disabled />);
    });
    const pressable = findPressable(tree);
    expect(pressable.props.disabled).toBe(true);
    act(() => pressable.props.onPress({}));
    expect(onPress).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("loading bloquea onPress (doble tap durante mutación) y muestra progreso en el CTA", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Guardar" onPress={onPress} loading />);
    });
    const pressable = findPressable(tree);
    expect(pressable.props.disabled).toBe(true);
    expect(pressable.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    act(() => pressable.props.onPress({}));
    expect(onPress).not.toHaveBeenCalled();

    let rendered!: ReturnType<typeof renderer.create>;
    act(() => {
      rendered = renderer.create(
        pressable.props.children({ pressed: false }) as React.ReactElement
      );
    });
    expect(rendered.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it.each([
    ["primary", color.brand, color.onBrand, color.brand, color.textPrimary],
    ["destructive", color.negative, color.onBrand, color.negative, color.negative],
  ] as const)(
    "variante %s: relleno en reposo, contorno al presionar — el texto nunca iguala su propio fondo",
    (variant, restBackground, restText, pressedBorder, pressedText) => {
      let tree!: ReturnType<typeof renderer.create>;
      act(() => {
        tree = renderer.create(<AppButton title="Acción" variant={variant} />);
      });

      expect(resolveStyle(tree, false)).toMatchObject({ backgroundColor: restBackground });
      expect(resolveChildrenColor(tree, false)).toBe(restText);

      const pressedStyle = resolveStyle(tree, true);
      expect(pressedStyle.backgroundColor).toBe("transparent");
      expect(pressedStyle.borderColor).toBe(pressedBorder);
      expect(resolveChildrenColor(tree, true)).toBe(pressedText);
      act(() => tree.unmount());
    }
  );

  it("variante secondary es gris y se aclara al presionar", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Agregar obligación" variant="secondary" />);
    });

    expect(resolveStyle(tree, false)).toMatchObject({ backgroundColor: color.surfaceElevated, borderColor: color.borderSubtle });
    expect(resolveChildrenColor(tree, false)).toBe(color.textPrimary);

    expect(resolveStyle(tree, true)).toMatchObject({ backgroundColor: color.border });
    expect(resolveChildrenColor(tree, true)).toBe(color.textPrimary);
    act(() => tree.unmount());
  });

  it("la acción compacta tiene contorno visible y una superficie táctil de 48", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppButton title="Ver más" variant="text" nameIcon="chevron-right" />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Ver más")).toBe(true);
    expect(resolveStyle(tree, false)).toMatchObject({
      borderWidth: 1,
      borderColor: color.borderSubtle,
      minHeight: 48,
    });
    act(() => tree.unmount());
  });

  it("variante text usa textAndIconColor cuando se pasa, en vez del token por defecto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppButton title="Eliminar cuenta" variant="text" textAndIconColor={color.negative} />
      );
    });
    const text = tree.root.findAllByType(Text).find((t) => t.props.children === "Eliminar cuenta")!;
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ color: color.negative });
    act(() => tree.unmount());
  });

  it("accessibilityLabel usa el título por defecto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Guardar cambios" />);
    });
    expect(findPressable(tree).props.accessibilityLabel).toBe("Guardar cambios");
    expect(findPressable(tree).props.accessibilityRole).toBe("button");
    act(() => tree.unmount());
  });
});
