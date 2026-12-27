// U-00.1 — baseline visual (deuda del anexo §6.4 sobre este archivo).
// S-02.5 corrigió la parte de fecha ("muestra createdAt y no el
// vencimiento", plan §6.2): la ficha de S-02.5 la agenda explícitamente como
// hotfix acotado al modelo v1 actual (expirationDate), independiente del
// reemplazo completo por BillCard/dueAt que sigue siendo PR-06 (S-06.3/
// U-06.1) — ese reemplazo trae el modelo v2 completo (estado, cuenta,
// categoría), no solo el campo de fecha.

import React from "react";
import { Animated, Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import PaymentCard from "./index";
import { Payment } from "@/src/models/Payment";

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

const basePayment: Payment = {
  id: "pay-1",
  name: "Arriendo",
  amount: 800000,
  expirationDate: new Date("2026-03-01T00:00:00.000Z"),
  paymentSources: [],
  categories: [],
  alertDaysBefore: 3,
};

describe("PaymentCard", () => {
  it("muestra el nombre y el monto con signo negativo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<PaymentCard payment={basePayment} />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);

    expect(texts).toContain("Arriendo");
    expect(texts.flat().join("")).toContain("-");
    act(() => tree.unmount());
  });

  it("muestra la fecha de vencimiento (expirationDate), no createdAt", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<PaymentCard payment={basePayment} />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain(
      new Date(basePayment.expirationDate).toLocaleDateString()
    );
    act(() => tree.unmount());
  });

  it("muestra 'Fecha no disponible' si expirationDate no viene definida", () => {
    const paymentWithoutDate = {
      ...basePayment,
      expirationDate: undefined as unknown as Date,
    };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<PaymentCard payment={paymentWithoutDate} />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Fecha no disponible");
    act(() => tree.unmount());
  });

  it("oculta el botón de menú cuando withoutActions es true", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<PaymentCard payment={basePayment} withoutActions />);
    });
    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    act(() => tree.unmount());
  });

  // No cubierto aquí: abrir el menú depende de menuButtonRef.current
  // .measureInWindow(...), que no dispara su callback en react-test-renderer
  // (no hay layout real). Sin esa medición nunca se activa `menuVisible`, así
  // que la ruta "editar"/"eliminar" desde el menú queda fuera de esta
  // baseline. Mismo límite documentado en AppComboBox (measure) — no es
  // exclusivo de PaymentCard.
});
