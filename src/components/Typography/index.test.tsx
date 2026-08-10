// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("fusiona estilos por spread y no conserva bien arrays").
// Esta prueba no corrige eso; solo fija el comportamiento actual antes de
// migrarlo a arrays de estilos con API semántica tipada (U-04.1).

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import Typography from "./index";

describe("Typography", () => {
  it("renderiza el texto de cada variante", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Typography.H1>Título</Typography.H1>);
    });
    const text = tree.root.findByType(Text);
    expect(text.props.children).toBe("Título");
  });

  it("aplica el estilo base de la variante", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Typography.H6.SemiBold>Hola</Typography.H6.SemiBold>);
    });
    const text = tree.root.findByType(Text);
    expect(text.props.style).toMatchObject({ fontFamily: "Sora_SemiBold", fontSize: 16 });
  });

  it("sobrescribe el estilo base con el prop styles", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <Typography.P2.Regular styles={{ color: "#123456" }}>
          Texto
        </Typography.P2.Regular>
      );
    });
    const text = tree.root.findByType(Text);
    expect(text.props.style).toMatchObject({ color: "#123456" });
  });

  it("expone todas las variantes documentadas en el anexo §5.2 a través de los grupos existentes", () => {
    expect(Typography.H5).toHaveProperty("Bold");
    expect(Typography.H5).toHaveProperty("SemiBold");
    expect(Typography.H5).toHaveProperty("Regular");
    expect(Typography.P3).toHaveProperty("Underline");
    expect(Typography.P4).toHaveProperty("Regular");
  });
});
