import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { MaterialIcons } from "@expo/vector-icons";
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

  // U-04.5: forma aditiva {label, tone, icon?} que AccountCard usa para
  // "Archivada" — BillCard sigue usando {status} sin cambios (casos arriba).
  it("forma {label, tone} muestra la etiqueta recibida con el icono opcional", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<StatusBadge label="Archivada" tone="neutral" icon="archive" />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Archivada");
    expect(tree.root.findAllByType(MaterialIcons)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("forma {label, tone} sin icon no renderiza ningún MaterialIcons", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<StatusBadge label="No incluida" tone="warning" />);
    });

    expect(tree.root.findAllByType(MaterialIcons)).toHaveLength(0);
    act(() => tree.unmount());
  });
});
