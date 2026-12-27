// U-04.3 — AmountField nuevo (anexo §6.1: "edición en unidad canónica,
// formato visual y moneda derivada"). Compone TextField; usa
// formatMoney/parseMoneyInput (ADR-0003) en vez de reimplementar el parseo.

import React from "react";
import { Text, TextInput } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AmountField } from "./index";
import { formatMoney } from "@/src/domain/money";

const findInput = (tree: ReturnType<typeof renderer.create>) => tree.root.findByType(TextInput);

describe("AmountField", () => {
  it.each([[0, true], [100000, false], [null, true]])(
    "hero: al tocarlo selecciona «$ 0», pero no un importe ya escrito (%s)",
    (amountMinor, shouldSelect) => {
      let tree!: ReturnType<typeof renderer.create>;
      act(() => {
        tree = renderer.create(
          <AmountField label="Saldo inicial" appearance="hero" amountMinor={amountMinor} currency="COP" onChangeAmount={jest.fn()} />
        );
      });
      const input = findInput(tree);
      expect(input.props.selectTextOnFocus).toBe(shouldSelect);
      expect(input.props.value).toBe(formatMoney(amountMinor ?? 0, "COP"));
      act(() => tree.unmount());
    }
  );

  it.each([[true], [undefined]])("hero: solo abre con el teclado si se le pide (%s)", (autoFocus) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Saldo inicial" appearance="hero" amountMinor={0} currency="COP" onChangeAmount={jest.fn()} autoFocus={autoFocus} />
      );
    });
    expect(findInput(tree).props.autoFocus).toBe(autoFocus);
    act(() => tree.unmount());
  });

  it("muestra el monto formateado cuando no está enfocado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={150000} currency="COP" onChangeAmount={jest.fn()} />
      );
    });
    expect(findInput(tree).props.value).toBe(formatMoney(150000, "COP"));
    act(() => tree.unmount());
  });

  it("amountMinor null muestra el campo vacío, no '0'", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={null} currency="COP" onChangeAmount={jest.fn()} />
      );
    });
    expect(findInput(tree).props.value).toBe("");
    act(() => tree.unmount());
  });

  it("muestra la moneda como sufijo derivado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={1000} currency="USD" onChangeAmount={jest.fn()} />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "USD")).toBe(true);
    act(() => tree.unmount());
  });

  it("onChangeAmount recibe el entero canónico, no la cadena formateada", () => {
    const onChangeAmount = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={0} currency="COP" onChangeAmount={onChangeAmount} />
      );
    });
    act(() => findInput(tree).props.onChangeText("150.000"));
    expect(onChangeAmount).toHaveBeenCalledWith(150000);
    act(() => tree.unmount());
  });

  it("texto vacío entrega amountMinor null, no NaN ni 0", () => {
    const onChangeAmount = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={1000} currency="COP" onChangeAmount={onChangeAmount} />
      );
    });
    act(() => findInput(tree).props.onChangeText(""));
    expect(onChangeAmount).toHaveBeenCalledWith(null);
    act(() => tree.unmount());
  });

  it("teclado decimal-pad para captura numérica", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={0} currency="COP" onChangeAmount={jest.fn()} />
      );
    });
    expect(findInput(tree).props.keyboardType).toBe("decimal-pad");
    act(() => tree.unmount());
  });

  it("reformatea al perder el foco con el amountMinor vigente", () => {
    const onChangeAmount = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={150000} currency="COP" onChangeAmount={onChangeAmount} />
      );
    });
    act(() => findInput(tree).props.onFocus());
    act(() => findInput(tree).props.onChangeText("150.000"));
    act(() => findInput(tree).props.onBlur());
    expect(findInput(tree).props.value).toBe(formatMoney(150000, "COP"));
    act(() => tree.unmount());
  });

  it("formatea el valor en vivo mientras se escribe (símbolo y miles)", () => {
    const onChangeAmount = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={null} currency="COP" onChangeAmount={onChangeAmount} />
      );
    });
    act(() => findInput(tree).props.onFocus());
    act(() => findInput(tree).props.onChangeText("35000"));
    expect(findInput(tree).props.value).toContain("$");
    expect(findInput(tree).props.value).toContain("35.000");
    expect(onChangeAmount).toHaveBeenLastCalledWith(35000);
    act(() => tree.unmount());
  });

  it("USD: no completa decimales mientras se escribe", () => {
    const onChangeAmount = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField label="Monto" amountMinor={null} currency="USD" onChangeAmount={onChangeAmount} />
      );
    });
    act(() => findInput(tree).props.onFocus());
    act(() => findInput(tree).props.onChangeText("1,5"));
    expect(findInput(tree).props.value).toMatch(/1,5$/);
    expect(onChangeAmount).toHaveBeenLastCalledWith(150);
    act(() => tree.unmount());
  });

  it("hero: una sola línea dice qué es y en qué moneda", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField appearance="hero" label="Monto" amountMinor={35000} currency="COP" onChangeAmount={jest.fn()} />
      );
    });
    const texts = tree.root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContainEqual(["Monto", " en ", "COP"]);
    expect(findInput(tree).props.value).toBe(formatMoney(35000, "COP"));
    act(() => tree.unmount());
  });

  it("propaga disabled/error/helperText a TextField", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AmountField
          label="Monto"
          amountMinor={1000}
          currency="COP"
          onChangeAmount={jest.fn()}
          error
          errorText="El monto debe ser mayor a cero"
          disabled
        />
      );
    });
    expect(findInput(tree).props.editable).toBe(false);
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "El monto debe ser mayor a cero")).toBe(true);
    act(() => tree.unmount());
  });

  it("hero: vacío muestra «$ 0» sin entregar un monto, y lo escrito lo reemplaza", () => {
    let tree!: ReturnType<typeof renderer.create>;
    const onChangeAmount = jest.fn();
    act(() => {
      tree = renderer.create(<AmountField appearance="hero" label="Monto" amountMinor={null} currency="COP" onChangeAmount={onChangeAmount} />);
    });
    const zero = formatMoney(0, "COP");
    act(() => findInput(tree).props.onFocus());
    expect(findInput(tree).props.value).toBe(zero);
    expect(onChangeAmount).not.toHaveBeenCalled();
    act(() => findInput(tree).props.onChangeText("5"));
    expect(onChangeAmount).toHaveBeenLastCalledWith(5);
    act(() => findInput(tree).props.onChangeText(""));
    expect(onChangeAmount).toHaveBeenLastCalledWith(null);
    expect(findInput(tree).props.value).toBe(zero);
    // The cursor can also be placed before or after the zero.
    act(() => findInput(tree).props.onChangeText(zero.replace("0", "50")));
    expect(onChangeAmount).toHaveBeenLastCalledWith(5);
    act(() => findInput(tree).props.onChangeText(""));
    act(() => findInput(tree).props.onChangeText(`${zero}7`));
    expect(onChangeAmount).toHaveBeenLastCalledWith(7);
    act(() => tree.unmount());
  });
});
