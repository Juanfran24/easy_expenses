import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import StatusBadge from "./index";

describe("StatusBadge", () => {
  it.each([
    ["scheduled", "Programado"],
    ["due", "Vence hoy"],
    ["overdue", "Vencido"],
    ["paid", "Pagado"],
    ["skipped", "Omitido"],
  ] as const)("estado %s muestra la etiqueta textual %s (nunca solo color)", (status, label) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<StatusBadge status={status} />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain(label);
    act(() => tree.unmount());
  });
});
