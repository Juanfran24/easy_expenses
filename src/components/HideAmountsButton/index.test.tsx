import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AccountCard } from "../AccountCard";
import { HideAmountsButton } from "./index";
import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";

const render = () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<>
      <HideAmountsButton />
      <AccountCard name="Ahorros" type="savings" typeLabel="Banco" balanceMinor={-250_000} currency="COP" includeInTotal archived={false} onPress={jest.fn()} />
    </>);
  });
  const press = (label: string) => act(() => {
    tree.root.findAll((node) => node.props?.accessibilityLabel === label && node.props.onPress)[0].props.onPress();
  });
  const texts = () => tree.root.findAllByType(Text).map(({ props }) => [props.children, props.accessibilityLabel]);
  return { tree, press, texts };
};

it("oculta y vuelve a mostrar los montos, con un texto claro para el lector de pantalla", () => {
  const { tree, press, texts } = render();
  expect(texts()).toContainEqual(["-$\u00a0250.000", undefined]);
  press("Ocultar montos");
  expect(texts()).toContainEqual(["-$\u00a0••••••", "-monto oculto"]);
  expect(JSON.stringify(tree.toJSON())).not.toContain("250.000");
  press("Mostrar montos");
  expect(texts()).toContainEqual(["-$\u00a0250.000", undefined]);
  act(() => tree.unmount());
});

it("oculta los montos mientras no se sabe la preferencia", () => {
  useHiddenAmounts.setState({ hidden: undefined });
  const { tree, texts } = render();
  expect(texts()).toContainEqual(["-$\u00a0••••••", "-monto oculto"]);
  act(() => tree.unmount());
});
