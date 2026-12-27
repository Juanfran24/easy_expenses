import React from "react";
import { Pressable, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";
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

  it.each([
    ["el saldo y el tipo", {}, /^Ver detalle de Nequi\. \$\s200\.000\. Billetera digital$/],
    ["que está archivada", { archived: true }, /\. Billetera digital\. Archivada$/],
    ["que no suma al total", { includeInTotal: false }, /\. Billetera digital\. No incluida en el total$/],
  ])("el lector de pantalla dice %s", (_case, props, spoken) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AccountCard {...baseProps} {...props} />);
    });

    expect(tree.root.findAllByType(PressableType)[0].props.accessibilityLabel).toMatch(spoken);
    act(() => tree.unmount());
  });

  it("con los montos ocultos, el lector de pantalla tampoco dice el saldo", () => {
    useHiddenAmounts.setState({ hidden: true });
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AccountCard {...baseProps} />);
    });

    expect(tree.root.findAllByType(PressableType)[0].props.accessibilityLabel)
      .toBe("Ver detalle de Nequi. monto oculto. Billetera digital");
    act(() => tree.unmount());
  });
});
