// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("modal blanco dentro del tema dark y sin búsqueda/estado
// seleccionado robusto"). Reemplazo por bottom sheet temático: U-04.3.

import React from "react";
import { Modal, Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppSelect } from "./index";

const items = [
  { label: "Efectivo", value: "cash" },
  { label: "Electrónico", value: "electronic" },
];

describe("AppSelect", () => {
  it("muestra el placeholder cuando no hay valor seleccionado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppSelect
          label="Tipo de pago"
          value={null}
          onValueChange={jest.fn()}
          items={items}
          placeholder="Selecciona una opción"
        />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Selecciona una opción")).toBe(
      true
    );
  });

  it("muestra el label del item seleccionado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppSelect
          label="Tipo de pago"
          value="cash"
          onValueChange={jest.fn()}
          items={items}
        />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Efectivo")).toBe(true);
  });

  it("el modal está cerrado por defecto y abre al presionar", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppSelect
          label="Tipo de pago"
          value={null}
          onValueChange={jest.fn()}
          items={items}
        />
      );
    });
    expect(tree.root.findByType(Modal).props.visible).toBe(false);

    act(() => {
      tree.root.findByType(TouchableOpacity).props.onPress();
    });

    expect(tree.root.findByType(Modal).props.visible).toBe(true);
  });

  it("llama a onValueChange con el value del item elegido", () => {
    const onValueChange = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppSelect
          label="Tipo de pago"
          value={null}
          onValueChange={onValueChange}
          items={items}
        />
      );
    });

    act(() => {
      tree.root.findByType(TouchableOpacity).props.onPress();
    });
    const optionButtons = tree.root
      .findAllByType(TouchableOpacity)
      .filter((node) => node.findAllByType(Text)[0]?.props.children === "Electrónico");

    act(() => {
      optionButtons[0].props.onPress();
    });

    expect(onValueChange).toHaveBeenCalledWith("electronic");
  });
});
