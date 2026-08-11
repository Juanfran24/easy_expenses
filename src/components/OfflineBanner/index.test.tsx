import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { MaterialIcons } from "@expo/vector-icons";
import OfflineBanner from "./index";

describe("OfflineBanner", () => {
  it("usa el copy base del anexo §7.1 por defecto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<OfflineBanner />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain(
      "Sin conexión. Estás viendo la información disponible en este dispositivo."
    );
    expect(tree.root.findByType(MaterialIcons).props.name).toBe("cloud-off");
    act(() => tree.unmount());
  });

  it("permite un mensaje distinto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<OfflineBanner message="Personalizado" />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Personalizado");
    act(() => tree.unmount());
  });

  it("muestra la fecha de última actualización cuando se conoce (offline con caché)", () => {
    const lastUpdatedAt = new Date("2026-08-01T10:00:00.000Z");
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<OfflineBanner lastUpdatedAt={lastUpdatedAt} />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(
      texts.some(
        (t) =>
          typeof t === "string" && t.startsWith("Última actualización:")
      )
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("no promete sincronización: sin lastUpdatedAt no muestra esa línea (offline sin datos)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<OfflineBanner />);
    });
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(
      texts.some(
        (t) => typeof t === "string" && t.startsWith("Última actualización:")
      )
    ).toBe(false);
    act(() => tree.unmount());
  });
});
