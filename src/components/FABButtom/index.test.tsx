import React from "react";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import SpeedFabView from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({ Navigation: () => mockNavigation }));
jest.mock("../BottomSheet", () => ({
  BottomSheet: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? children : null,
}));

const open = (tree: ReturnType<typeof renderer.create>) => {
  act(() => press(tree, "Registrar movimiento"));
};
const press = (tree: ReturnType<typeof renderer.create>, label: string) => {
  const button = tree.root.findAllByProps({ accessibilityLabel: label })
    .find((node) => typeof node.props.onPress === "function");
  if (!button) throw new Error(`Falta la acción ${label}`);
  button.props.onPress();
};

describe("SpeedFabView", () => {
  beforeEach(() => {
    mockNavigation.navigate.mockReset();
  });

  it.each([
    { extended: false, transfer: "Transferir" },
    { extended: true, transfer: "Registrar transferencia" },
  ])("solo navega al formulario v2 (extended=$extended)", ({ extended, transfer }) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<SpeedFabView extended={extended} />); });
    open(tree);
    act(() => press(tree, "Registrar ingreso"));
    open(tree);
    act(() => press(tree, "Registrar gasto"));
    open(tree);
    act(() => press(tree, transfer));
    expect(mockNavigation.navigate.mock.calls).toEqual([
      ["CreateTransactionV2", { type: "income" }],
      ["CreateTransactionV2", { type: "expense" }],
      ["CreateTransactionV2", { type: "transfer" }],
    ]);
    act(() => tree.unmount());
  });
});
