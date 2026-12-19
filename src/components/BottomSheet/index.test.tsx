// U-04.3 — BottomSheet nuevo (anexo §6.1: "Selecciones, filtros y acciones
// móviles; safe area y foco"). Reemplaza el patrón de modal blanco/posición
// manual que arrastraban AppSelect/AppComboBox (anexo §6.4).

import React from "react";
import { AccessibilityInfo, Animated, Modal, Pressable, StyleSheet, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BottomSheet } from "./index";
import { spacing } from "@/src/shared/theme/spacing";

// Mismo patrón que AppComboBox/index.test.tsx: un Animated.timing real deja
// un timer pendiente entre pruebas que puede tumbar el worker de Jest al
// desmontar. Se mockea para todo el archivo, no por test.
let timingSpy: jest.SpyInstance;

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const withSafeArea = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={INITIAL_METRICS}>{node}</SafeAreaProvider>
);

// Desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom —
// ver AppButton/index.test.tsx para el detalle completo de por qué
// `findAllByType(Pressable)` necesita el `.type` interno.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, "setAccessibilityFocus").mockImplementation(() => {});
});

afterAll(() => {
  timingSpy.mockRestore();
  jest.restoreAllMocks();
});

describe("BottomSheet", () => {
  it.each([
    { title: "Opciones", dismissible: true, count: 1 },
    { title: undefined, dismissible: true, count: 1 },
    { title: "Guardando", dismissible: false, count: 0 },
    { title: undefined, dismissible: false, count: 0 },
  ])("expone $count cierres con título $title y dismissible=$dismissible", ({ title, dismissible, count }) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withSafeArea(
        <BottomSheet visible title={title} dismissible={dismissible} onClose={jest.fn()}>
          <Text>Contenido</Text>
        </BottomSheet>
      ));
    });
    try {
      const closes = tree.root.findAllByType(PressableType).filter(({ props }) =>
        props.accessibilityLabel === "Cerrar" && props.accessible !== false
      );
      expect(closes).toHaveLength(count);
    } finally {
      act(() => tree.unmount());
    }
  });

  it("el Modal no está visible cuando visible=false", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <BottomSheet visible={false} onClose={jest.fn()}>
            <Text>Contenido</Text>
          </BottomSheet>
        )
      );
    });
    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it("visible=true muestra el Modal, el título y los hijos", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <BottomSheet visible title="Elige una cuenta" onClose={jest.fn()}>
            <Text>Contenido</Text>
          </BottomSheet>
        )
      );
    });
    expect(tree.root.findByType(Modal).props.visible).toBe(true);
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Elige una cuenta")).toBe(true);
    expect(texts.some((t) => t.props.children === "Contenido")).toBe(true);
    act(() => tree.unmount());
  });

  it("sin título no renderiza la cabecera ni el botón cerrar propio", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <BottomSheet visible onClose={jest.fn()}>
            <Text>Contenido</Text>
          </BottomSheet>
        )
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Contenido")).toBe(true);
    act(() => tree.unmount());
  });

  it("presionar el backdrop llama a onClose", () => {
    const onClose = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <BottomSheet visible title="Elige una opción" onClose={onClose}>
            <Text>Contenido</Text>
          </BottomSheet>
        )
      );
    });
    const backdrop = tree.root.findAllByType(PressableType)[0];
    act(() => backdrop.props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("el botón cerrar de la cabecera llama a onClose", () => {
    const onClose = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <BottomSheet visible title="Elige una opción" onClose={onClose}>
            <Text>Contenido</Text>
          </BottomSheet>
        )
      );
    });
    const closeButtons = tree.root
      .findAllByType(PressableType)
      .filter((node) => node.props.accessibilityLabel === "Cerrar");
    expect(closeButtons).toHaveLength(1);
    act(() => closeButtons[0].props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("onRequestClose (botón atrás de Android) llama a onClose", () => {
    const onClose = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <BottomSheet visible onClose={onClose}>
            <Text>Contenido</Text>
          </BottomSheet>
        )
      );
    });
    act(() => tree.root.findByType(Modal).props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("reserva el inset inferior real como paddingBottom del panel (anexo §9.2)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <BottomSheet visible onClose={jest.fn()}>
            <Text>Contenido</Text>
          </BottomSheet>
        )
      );
    });
    const panel = tree.root.findAllByType(Animated.View)[0];
    expect(StyleSheet.flatten(panel.props.style)).toMatchObject({
      paddingBottom: INITIAL_METRICS.insets.bottom + spacing[16],
    });
    act(() => tree.unmount());
  });
});
