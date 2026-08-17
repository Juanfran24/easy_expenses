import React from "react";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import SpeedFabView from "./index";

const mockNavigation = createNavigationMock();
let mockDataVersion: "v1" | "v2" = "v2";

jest.mock("@/src/utils", () => ({ Navigation: () => mockNavigation }));
jest.mock("@/src/features/migration/hooks/useDataVersion", () => ({
  useDataVersion: () => ({ dataVersion: mockDataVersion }),
}));

const open = (tree: ReturnType<typeof renderer.create>) => {
  act(() => tree.root.findByProps({ accessibilityLabel: "Agregar movimiento" }).props.onPress());
};

describe("SpeedFabView", () => {
  beforeEach(() => {
    mockNavigation.navigate.mockReset();
    mockDataVersion = "v2";
  });

  it("en v2 ofrece ingreso, gasto y transferencia con parámetros canónicos", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<SpeedFabView />); });
    open(tree);

    act(() => tree.root.findByProps({ accessibilityLabel: "Registrar ingreso" }).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateTransactionV2", { type: "income" });
    open(tree);
    act(() => tree.root.findByProps({ accessibilityLabel: "Registrar gasto" }).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateTransactionV2", { type: "expense" });
    open(tree);
    act(() => tree.root.findByProps({ accessibilityLabel: "Transferir" }).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateTransactionV2", { type: "transfer" });
    act(() => tree.unmount());
  });

  it("en v1 conserva solo ingreso y gasto", () => {
    mockDataVersion = "v1";
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<SpeedFabView />); });
    open(tree);

    expect(tree.root.findAllByProps({ accessibilityLabel: "Transferir" })).toHaveLength(0);
    act(() => tree.root.findByProps({ accessibilityLabel: "Registrar ingreso" }).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateAndEditTransactions", { type: "ingreso" });
    open(tree);
    act(() => tree.root.findByProps({ accessibilityLabel: "Registrar gasto" }).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateAndEditTransactions", { type: "gasto" });
    act(() => tree.unmount());
  });
});
