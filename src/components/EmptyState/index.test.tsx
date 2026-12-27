import React from "react";
import { Animated, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { MaterialIcons } from "@expo/vector-icons";
import EmptyState from "./index";

// EmptyState puede renderizar un AppButton (acción opcional), que anima un
// Animated.timing real en cada pulsación (deuda del anexo §6.4). Mismo
// motivo/patrón que AppButton/index.test.tsx.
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

describe("EmptyState", () => {
  it("muestra título, descripción e ícono", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <EmptyState
          icon="announcement"
          title="Aún no tienes movimientos."
          description="Registra un ingreso, gasto o transferencia."
        />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Aún no tienes movimientos.");
    expect(texts).toContain("Registra un ingreso, gasto o transferencia.");
    expect(tree.root.findByType(MaterialIcons).props.name).toBe("announcement");
    act(() => tree.unmount());
  });

  it("no renderiza acción si no se pasan actionLabel/onAction", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<EmptyState icon="announcement" title="Vacío" />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Agregar");
    act(() => tree.unmount());
  });

  it("renderiza la acción y la ejecuta al presionar", () => {
    const onAction = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <EmptyState
          icon="announcement"
          title="Vacío"
          actionLabel="Agregar"
          onAction={onAction}
        />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Agregar");

    act(() => {
      tree.root.findByProps({ title: "Agregar" }).props.onPress();
    });
    expect(onAction).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
