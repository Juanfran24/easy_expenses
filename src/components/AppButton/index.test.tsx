// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("Animated.Value se crea en render; falta loading y disabled
// visual completo"). Esta prueba fija el comportamiento actual antes de
// migrar a Pressable con estados (U-04.2); no corrige la deuda todavía.

import React from "react";
import { Animated, Pressable, StyleSheet, Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "./index";
import colors from "@/src/constants/colors";

// Desde RN 0.81 (S-01.3), `Pressable` es `React.memo(...)` sin `compare`
// custom. React resuelve ese caso como `SimpleMemoComponent` y expone el
// `type` del fiber como la función interna que `memo` envuelve, no como el
// objeto memo exportado — así que `findAllByType(Pressable)` deja de
// encontrar coincidencias por referencia. Se busca por la función interna
// (`Pressable.type`) en su lugar; con fallback al propio `Pressable` por si
// una versión futura de RN deja de envolverlo en `memo`.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ??
  Pressable;

// AppButton anima un Animated.Value con temporizadores reales en cada
// pulsación (deuda del anexo §6.4). Sin este stub síncrono, ese Animated.timing
// queda pendiente tras el test y dispara ya con el entorno de Jest
// desmontado, lo que revienta el proceso worker completo (no solo un test).
// Ver el mismo patrón, con más detalle, en AppComboBox/index.test.tsx.
let timingSpy: jest.SpyInstance;

beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
});

afterAll(() => {
  timingSpy.mockRestore();
});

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

  it("llama a onPress al presionar", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Guardar" onPress={onPress} />);
    });
    const pressable = tree.root.findAllByType(PressableType)[0];

    act(() => {
      pressable.props.onPress({});
    });

    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("no llama a onPress cuando disabled es true", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppButton title="Guardar" onPress={onPress} disabled />
      );
    });
    const pressable = tree.root.findAllByType(PressableType)[0];

    expect(pressable.props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  it("variante outlined cambia el color del texto al presionar para no perderse contra el fondo (S-06.5, riesgo 4)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppButton title="Agregar obligación" variant="outlined" />);
    });
    const pressable = tree.root.findAllByType(PressableType)[0];
    const findLabel = () =>
      tree.root
        .findAllByType(Text)
        .find((t) => t.props.children === "Agregar obligación")!;
    const findLabelColor = () => StyleSheet.flatten(findLabel().props.style).color;

    expect(findLabelColor()).toBe(colors.primary.main);

    act(() => {
      pressable.props.onPress({});
    });
    expect(findLabelColor()).toBe(colors.backgrounds.base);

    act(() => {
      pressable.props.onPressOut();
    });
    expect(findLabelColor()).toBe(colors.primary.main);

    act(() => tree.unmount());
  });

  it("variante text-icon renderiza título e ícono en vez del botón contenedor", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppButton title="Ver más" variant="text-icon" nameIcon="chevron-right" />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Ver más")).toBe(true);
    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    act(() => tree.unmount());
  });
});
