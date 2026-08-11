// Smoke de configuración (S-00.1), no de componentes.
//
// Verifica que el proyecto `components` puede transformar JSX/TSX y renderizar con
// `react-test-renderer` bajo el preset de React Native. La baseline visual real de
// los componentes de la app es U-00.1.

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";

describe("proyecto de pruebas de componentes", () => {
  it("renderiza un componente de React Native", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Text>Easy Expenses</Text>);
    });

    expect(tree.toJSON()).toBeTruthy();
  });
});
