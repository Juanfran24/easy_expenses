import React from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SpaceHeader } from "../SpaceHeader";
import { SpaceScreen } from "./index";

jest.mock("../SpaceHeader", () => ({ SpaceHeader: () => null }));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe("SpaceScreen", () => {
  it.each([true, false])("mantiene el header fuera del contenido con scroll=%s", (scroll) => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <SpaceScreen scroll={scroll}><Text>Contenido de la pestaña</Text></SpaceScreen>
        </SafeAreaProvider>,
      );
    });

    const header = tree.root.findByType(SpaceHeader);
    const body = scroll ? tree.root.findByType(ScrollView) : tree.root.findByType(Text).parent!;
    expect(body.findAllByType(SpaceHeader)).toHaveLength(0);
    expect(StyleSheet.flatten(header.parent?.props.style)).toMatchObject({ paddingHorizontal: 16 });
    expect(StyleSheet.flatten(scroll ? body.props.contentContainerStyle : body.props.style)).toMatchObject({ paddingHorizontal: 16 });
    act(() => tree.unmount());
  });
});
