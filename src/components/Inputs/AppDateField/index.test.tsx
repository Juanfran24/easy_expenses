// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("locale fijo es-ES, solo fecha y sin error/helper").

import React from "react";
import { Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppDateField } from "./index";

describe("AppDateField", () => {
  it("muestra 'Seleccionar fecha' cuando value es null", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppDateField label="Fecha de vencimiento" value={null} onChange={jest.fn()} />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Seleccionar fecha")).toBe(true);
    act(() => tree.unmount());
  });

  it("muestra la fecha formateada con locale es-ES cuando hay value", () => {
    const value = new Date("2026-03-15T00:00:00.000Z");
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppDateField label="Fecha de vencimiento" value={value} onChange={jest.fn()} />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === value.toLocaleDateString("es-ES", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }))).toBe(true);
    act(() => tree.unmount());
  });

  it("el picker nativo no se muestra hasta presionar el campo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppDateField label="Fecha de vencimiento" value={null} onChange={jest.fn()} />
      );
    });
    expect(
      tree.root.findAllByProps({ mode: "date" })
    ).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("abre el picker al presionar el campo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppDateField label="Fecha de vencimiento" value={null} onChange={jest.fn()} />
      );
    });

    act(() => {
      tree.root.findByType(TouchableOpacity).props.onPress();
    });

    expect(tree.root.findAllByProps({ mode: "date" }).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });
});
