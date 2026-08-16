import React from "react";
import { Pressable, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AccountCard } from "./index";

// Desde RN 0.81, `Pressable` es `React.memo(...)` — ver AppButton/index.test.tsx.
const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

const baseProps = {
  name: "Nequi",
  type: "wallet" as const,
  typeLabel: "Billetera digital",
  balanceMinor: 200000,
  currency: "COP" as const,
  includeInTotal: true,
  archived: false,
  onPress: jest.fn(),
};

describe("AccountCard", () => {
  it("muestra nombre, tipo y saldo formateado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AccountCard {...baseProps} />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Nequi");
    expect(texts).toContain("Billetera digital");
    expect(texts.some((c) => typeof c === "string" && c.includes("200.000"))).toBe(true);
    act(() => tree.unmount());
  });

  it("cuenta archivada muestra la insignia 'Archivada' en vez del aviso de exclusión del total", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AccountCard {...baseProps} archived includeInTotal={false} />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Archivada");
    expect(texts).not.toContain("No incluida en el total");
    act(() => tree.unmount());
  });

  it("cuenta activa que no entra al total muestra el aviso correspondiente", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AccountCard {...baseProps} includeInTotal={false} />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("No incluida en el total");
    act(() => tree.unmount());
  });

  it("tocar la tarjeta llama a onPress (única acción: ver detalle)", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AccountCard {...baseProps} onPress={onPress} />);
    });

    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("expone accessibilityLabel con el nombre de la cuenta", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AccountCard {...baseProps} />);
    });

    const card = tree.root.findAllByType(PressableType)[0];
    expect(card.props.accessibilityLabel).toBe("Ver detalle de Nequi");
    act(() => tree.unmount());
  });
});
