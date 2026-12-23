import React from "react";
import { StyleSheet, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import Typography from "./index";

describe("Typography — API legado (H1..P4)", () => {
  it("renderiza el texto de cada variante", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Typography.H1>Título</Typography.H1>);
    });
    const text = tree.root.findByType(Text);
    expect(text.props.children).toBe("Título");
  });

  it("aplica el estilo base de la variante por array de estilos, no por spread", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Typography.H6.SemiBold>Hola</Typography.H6.SemiBold>);
    });
    const text = tree.root.findByType(Text);
    expect(Array.isArray(text.props.style)).toBe(true);
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ fontFamily: "Figtree_SemiBold", fontSize: 16 });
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
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ color: "#123456" });
  });

  it("expone todas las variantes documentadas en el anexo §5.2 a través de los grupos existentes", () => {
    expect(Typography.H5).toHaveProperty("Bold");
    expect(Typography.H5).toHaveProperty("SemiBold");
    expect(Typography.H5).toHaveProperty("Regular");
    expect(Typography.P3).toHaveProperty("Underline");
    expect(Typography.P4).toHaveProperty("Regular");
  });
});

describe("Typography — API semántica (anexo §5.2, U-04.1)", () => {
  it("renderiza el texto de cada variante semántica", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Typography.Display>Monto</Typography.Display>);
    });
    const text = tree.root.findByType(Text);
    expect(text.props.children).toBe("Monto");
  });

  it.each([
    ["Figure", "figure", { fontFamily: "Figtree_Bold", fontSize: 40, lineHeight: 48 }],
    ["Display", "display", { fontFamily: "Figtree_Bold", fontSize: 28, lineHeight: 36 }],
    ["TitleLarge", "titleLarge", { fontFamily: "Figtree_Bold", fontSize: 28, lineHeight: 36 }],
    ["TitleMedium", "titleMedium", { fontFamily: "Figtree_SemiBold", fontSize: 20, lineHeight: 28 }],
    ["TitleSmall", "titleSmall", { fontFamily: "Figtree_SemiBold", fontSize: 16, lineHeight: 24 }],
    ["BodyLarge", "bodyLarge", { fontFamily: "Figtree_Regular", fontSize: 16, lineHeight: 24 }],
    ["BodyMedium", "bodyMedium", { fontFamily: "Figtree_Regular", fontSize: 16, lineHeight: 24 }],
    ["LabelLarge", "labelLarge", { fontFamily: "Figtree_SemiBold", fontSize: 16, lineHeight: 24 }],
    ["LabelMedium", "labelMedium", { fontFamily: "Figtree_SemiBold", fontSize: 14, lineHeight: 20 }],
    ["Caption", "caption", { fontFamily: "Figtree_Regular", fontSize: 14, lineHeight: 20 }],
    ["Micro", "micro", { fontFamily: "Figtree_SemiBold", fontSize: 12, lineHeight: 16 }],
  ] as const)("%s aplica el estilo del token typography.%s por array de estilos", (Variant, _token, expected) => {
    const Component = Typography[Variant];
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Component>Texto</Component>);
    });
    const text = tree.root.findByType(Text);
    expect(Array.isArray(text.props.style)).toBe(true);
    expect(StyleSheet.flatten(text.props.style)).toMatchObject(expected);
  });

  it("usa color.textPrimary por defecto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Typography.BodyLarge>Texto</Typography.BodyLarge>);
    });
    const text = tree.root.findByType(Text);
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ color: "#D6F7E8" });
  });

  it("sobrescribe el color por defecto con el prop styles", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <Typography.BodyLarge styles={{ color: "#F87171" }}>Texto</Typography.BodyLarge>
      );
    });
    const text = tree.root.findByType(Text);
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ color: "#F87171" });
  });
});
