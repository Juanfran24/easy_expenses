// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("posicionamiento manual por coordenadas y ancho de pantalla").
// Reemplazo por sheet/menú anclado que respete safe area: U-04.3.

import React from "react";
import { Animated, Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppComboBox } from "./index";

const items = [
  { label: "Salario", value: "salario" },
  { label: "Regalo", value: "regalo" },
];

// AppComboBox anima fadeAnim con Animated.timing en un useEffect que corre
// desde el primer montaje (deuda del anexo §6.4, misma familia que
// AppButton), y este archivo lo monta varias veces sin desmontar el árbol
// anterior. El Timing real que instala react-native/jest/setup.js queda
// pendiente entre pruebas y termina disparando ya con el entorno del
// archivo desmontado, lo que tumba el proceso worker completo (no solo un
// test) en vez de fallar limpio. El mock de Animated.timing se mantiene
// activo para todo el archivo (no por test) y cada árbol se desmonta al
// terminar, para no dejar ningún efecto pendiente entre pruebas.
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

describe("AppComboBox", () => {
  it("muestra el label cuando no hay valor seleccionado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppComboBox label="Categoría" items={items} onSelect={jest.fn()} />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Categoría")).toBe(true);
    act(() => tree.unmount());
  });

  it("muestra el label del item seleccionado en vez del label del campo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppComboBox
          label="Categoría"
          value="regalo"
          items={items}
          onSelect={jest.fn()}
        />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Regalo")).toBe(true);
    act(() => tree.unmount());
  });

  it("ejecuta onCustomAction en vez de abrir el dropdown cuando está habilitado", () => {
    const onCustomAction = jest.fn();
    const onSelect = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppComboBox
          label="Categoría"
          items={items}
          onSelect={onSelect}
          onCustomAction={onCustomAction}
          customActionEnabled
        />
      );
    });

    act(() => {
      tree.root.findAllByType(TouchableOpacity)[0].props.onPress();
    });

    expect(onCustomAction).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
