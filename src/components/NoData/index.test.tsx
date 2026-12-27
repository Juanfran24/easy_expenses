// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("no distingue vacío, carga, error u offline"). Se divide en
// EmptyState/ErrorState/OfflineBanner/Skeleton en U-02.2.

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { MaterialIcons } from "@expo/vector-icons";
import NoData from "./index";

describe("NoData", () => {
  it("muestra el título recibido", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <NoData icon="announcement" title="No hay transacciones disponibles." />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(
      texts.some((t) => t.props.children === "No hay transacciones disponibles.")
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("renderiza el ícono recibido", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<NoData icon="announcement" title="Vacío" />);
    });
    const icon = tree.root.findByType(MaterialIcons);
    expect(icon.props.name).toBe("announcement");
    act(() => tree.unmount());
  });

  it("no distingue vacío de error/carga: solo expone icon+title (deuda documentada, no corregida aquí)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<NoData icon="wifi-off" title="Sin conexión" />);
    });
    // Mismo componente para cualquier estado: no hay prop de tono, acción de
    // reintento ni distinción semántica todavía.
    expect(Object.keys(tree.root.findByType(NoData).props)).toEqual(
      expect.arrayContaining(["icon", "title"])
    );
    act(() => tree.unmount());
  });
});
