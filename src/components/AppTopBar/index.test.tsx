// U-04.2 — AppTopBar nuevo (anexo §6.1: "Volver, título, espacio activo y
// acciones accesibles").

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppTopBar } from "./index";
import { IconButton } from "../IconButton";

describe("AppTopBar", () => {
  it("renderiza el título", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppTopBar title="Cuentas" />);
    });
    expect(tree.root.findAllByType(Text).some((t) => t.props.children === "Cuentas")).toBe(true);
    act(() => tree.unmount());
  });

  it("sin onBack no muestra el botón volver", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppTopBar title="Cuentas" />);
    });
    expect(tree.root.findAllByType(IconButton)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("con onBack muestra el botón volver y lo dispara al presionar", () => {
    const onBack = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppTopBar title="Cuentas" onBack={onBack} />);
    });
    const backButton = tree.root.findAllByType(IconButton).find((b) => b.props.name === "arrow-back")!;
    expect(backButton).toBeDefined();
    act(() => backButton.props.onPress());
    expect(onBack).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("muestra el slot de espacio activo cuando se pasa", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTopBar title="Cuentas" activeSpaceSlot={<Text>Casa</Text>} />
      );
    });
    expect(tree.root.findAllByType(Text).some((t) => t.props.children === "Casa")).toBe(true);
    act(() => tree.unmount());
  });

  it("sin espacio activo no renderiza esa línea", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppTopBar title="Cuentas" />);
    });
    expect(tree.root.findAllByType(Text)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("renderiza cada acción como IconButton accesible y dispara su onPress", () => {
    const onFilter = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTopBar
          title="Movimientos"
          actions={[{ icon: "filter-list", onPress: onFilter, accessibilityLabel: "Filtrar" }]}
        />
      );
    });
    const action = tree.root.findAllByType(IconButton).find((b) => b.props.accessibilityLabel === "Filtrar")!;
    expect(action).toBeDefined();
    act(() => action.props.onPress());
    expect(onFilter).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
