import React from "react";
import { Animated } from "react-native";
import renderer, { act } from "react-test-renderer";
import Skeleton from "./index";

// Skeleton pulsa opacidad con Animated.loop (infinito por diseño). Dejarlo
// correr de verdad en Jest cuelga el archivo: no hay nada que lo detenga
// entre pruebas y cada timing real tarda 700ms. Se sustituye por un no-op
// (mismo motivo que AppButton/AppComboBox, ver sus tests), pero aquí con
// `loop` en vez de `timing`: mockear `timing` para que complete solo
// haría que `loop` se reinicie de forma síncrona e infinita.
let loopSpy: jest.SpyInstance;

beforeAll(() => {
  loopSpy = jest.spyOn(Animated, "loop").mockReturnValue({
    start: () => {},
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
});

afterAll(() => {
  loopSpy.mockRestore();
});

describe("Skeleton", () => {
  it("se oculta de lectores de pantalla: es un placeholder visual, no contenido", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Skeleton />);
    });
    const node = tree.root.findByProps({ testID: "skeleton" });
    expect(node.props.accessibilityElementsHidden).toBe(true);
    expect(node.props.importantForAccessibility).toBe("no-hide-descendants");
    act(() => tree.unmount());
  });

  it("usa ancho completo y 16px de alto por defecto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Skeleton />);
    });
    const node = tree.root.findByProps({ testID: "skeleton" });
    const flatStyle = [node.props.style].flat(Infinity);
    expect(flatStyle).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ width: "100%", height: 16 }),
      ])
    );
    act(() => tree.unmount());
  });

  it("acepta dimensiones explícitas para aproximar la forma del contenido real", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Skeleton width={48} height={48} borderRadius={24} />);
    });
    const node = tree.root.findByProps({ testID: "skeleton" });
    const flatStyle = [node.props.style].flat(Infinity);
    expect(flatStyle).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ width: 48, height: 48, borderRadius: 24 }),
      ])
    );
    act(() => tree.unmount());
  });
});
