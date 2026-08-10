// Smoke de configuración (S-00.1), no de componentes.
//
// Verifica que el proyecto `components` puede transformar JSX/TSX y renderizar con
// `react-test-renderer` bajo el preset de React Native. La baseline visual real de
// los componentes de la app es U-00.1.

import React from "react";
import { Text } from "react-native";
import renderer from "react-test-renderer";

describe("proyecto de pruebas de componentes", () => {
  it("renderiza un componente de React Native", () => {
    const tree = renderer.create(<Text>Easy Expenses</Text>).toJSON();

    expect(tree).toBeTruthy();
  });
});
