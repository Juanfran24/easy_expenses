// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("trunca por longitud; detalle modal y acciones compiten con
// el tap de tarjeta"). Reemplazo por fila accesible + detalle como ruta:
// U-05.4.

import React from "react";
import { Animated, Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { TransactionCard } from "./index";
import { Transaction } from "@/src/models/Transaction";

// El menú contextual anima fadeAnim con Animated.timing (deuda del anexo
// §6.4, misma familia que AppButton/AppComboBox). Se deja mockeado para
// todo el archivo por si algún test llega a abrirlo.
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

const baseTransaction: Transaction = {
  id: "tx-1",
  name: "Almuerzo",
  amount: 25000,
  date: new Date("2026-02-10T00:00:00.000Z"),
  category: "cat-1",
  type: "gasto",
  paymentMethod: "cash",
};

describe("TransactionCard", () => {
  it("muestra el nombre, la categoría y el monto con signo negativo para gasto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TransactionCard transaction={baseTransaction} categoryName="Alimentación" />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);

    expect(texts).toContain("Almuerzo");
    expect(texts).toContain("Alimentación");
    expect(texts.flat().join("")).toContain("-");
    act(() => tree.unmount());
  });

  it("muestra signo positivo para ingreso", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TransactionCard
          transaction={{ ...baseTransaction, type: "ingreso" }}
          categoryName="Salario"
        />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts.flat().join("")).toContain("+");
    act(() => tree.unmount());
  });

  it("trunca nombres de más de 15 caracteres (deuda documentada, no corregida aquí)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TransactionCard
          transaction={{ ...baseTransaction, name: "Nombre muy largo de transacción" }}
          categoryName="Alimentación"
        />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Nombre muy l...");
    act(() => tree.unmount());
  });

  it("oculta el botón de menú cuando withoutActions es true", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TransactionCard
          transaction={baseTransaction}
          categoryName="Alimentación"
          withoutActions
        />
      );
    });
    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(1); // solo la tarjeta
    act(() => tree.unmount());
  });

  it("abre el modal de detalle al presionar la tarjeta", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TransactionCard transaction={baseTransaction} categoryName="Alimentación" />
      );
    });
    const modalsBefore = tree.root
      .findAllByProps({ animationType: "fade" })
      .filter((m) => m.props.visible === true);
    expect(modalsBefore).toHaveLength(0);

    act(() => {
      tree.root.findAllByType(TouchableOpacity)[0].props.onPress();
    });

    const modalsAfter = tree.root
      .findAllByProps({ animationType: "fade" })
      .filter((m) => m.props.visible === true);
    expect(modalsAfter.length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });
});
