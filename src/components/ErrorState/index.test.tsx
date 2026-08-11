import React from "react";
import { Animated, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { MaterialIcons } from "@expo/vector-icons";
import ErrorState from "./index";

// Mismo motivo que EmptyState/AppButton: el botón "Reintentar" anima un
// Animated.timing real al pulsarlo.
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

describe("ErrorState", () => {
  it("muestra el mensaje recibido y el ícono de error", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <ErrorState
          message="No pudimos cargar la información. Inténtalo de nuevo."
          onRetry={() => {}}
        />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain(
      "No pudimos cargar la información. Inténtalo de nuevo."
    );
    expect(tree.root.findByType(MaterialIcons).props.name).toBe(
      "error-outline"
    );
    act(() => tree.unmount());
  });

  it("usa 'Reintentar' como etiqueta por defecto y ejecuta onRetry al presionar", () => {
    const onRetry = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<ErrorState message="Error" onRetry={onRetry} />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Reintentar");

    act(() => {
      tree.root.findByProps({ title: "Reintentar" }).props.onPress();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("permite sobreescribir la etiqueta del botón de reintento", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <ErrorState message="Error" onRetry={() => {}} retryLabel="Volver a intentar" />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Volver a intentar");
    expect(texts).not.toContain("Reintentar");
    act(() => tree.unmount());
  });
});
