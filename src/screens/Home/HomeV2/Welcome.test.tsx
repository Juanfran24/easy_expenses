import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import { Welcome } from "./Welcome";

const onAccount = jest.fn();
const onExpense = jest.fn();
let tree: ReturnType<typeof renderer.create>;
beforeEach(() => {
  jest.clearAllMocks();
  act(() => { tree = renderer.create(<Welcome onAccount={onAccount} onExpense={onExpense} />); });
});
afterEach(() => act(() => tree.unmount()));

const copy = () => tree.root.findAllByType(Text).map(({ props }) => props.children).filter((text) => typeof text === "string");
const option = (label: string) => tree.root.find((item) => item.props.accessibilityLabel === label && typeof item.props.onPress === "function");

it("pregunta dónde está la plata y ofrece las cuentas en orden", () => {
  expect(copy()).toEqual(expect.arrayContaining([
    "¿Dónde tienes tu plata?", "Empieza por una. Después agregas las demás.",
    "Nequi", "Bancolombia", "Efectivo", "Otra cuenta",
  ]));
  expect(copy().filter((text) => ["Nequi", "Bancolombia", "Efectivo", "Otra cuenta"].includes(text)))
    .toEqual(["Nequi", "Bancolombia", "Efectivo", "Otra cuenta"]);
});

it.each([
  ["Nequi", { name: "Nequi", type: "wallet" }],
  ["Bancolombia", { name: "Bancolombia", type: "savings" }],
  ["Efectivo", { name: "Efectivo", type: "cash" }],
  ["Otra cuenta", undefined],
])("«%s» abre la cuenta con lo que ya se sabe de ella", (label, preset) => {
  expect(option(label).props.accessibilityRole).toBe("button");
  act(() => option(label).props.onPress());
  expect(onAccount.mock.calls).toEqual([[preset]]);
});

it("permite registrar un gasto primero", () => {
  act(() => tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Prefiero registrar un gasto primero")!.props.onPress());
  expect(onExpense).toHaveBeenCalledTimes(1);
  expect(onAccount).not.toHaveBeenCalled();
});
