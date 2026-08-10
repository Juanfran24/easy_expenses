// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("solo comunica urgencia roja y no define acción"). Se
// reemplaza por AttentionCard con tono, estado y CTA explícito en U-06.1
// (Plan/Obligaciones, PR-06) — hoy no tiene onPress ni variantes de tono.

import React from "react";
import { Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import NotificationCard from "./index";

describe("NotificationCard", () => {
  it("muestra título y descripción", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <NotificationCard title="¡Vence pronto!" description="Pago cuota deuda 1 - 10 Jul" />
      );
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("¡Vence pronto!");
    expect(texts).toContain("Pago cuota deuda 1 - 10 Jul");
    act(() => tree.unmount());
  });

  it("es un TouchableOpacity sin onPress: no tiene acción todavía (deuda documentada, no corregida aquí)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <NotificationCard title="¡Vence pronto!" description="Detalle" />
      );
    });
    const touchable = tree.root.findByType(TouchableOpacity);
    expect(touchable.props.onPress).toBeUndefined();
    act(() => tree.unmount());
  });
});
