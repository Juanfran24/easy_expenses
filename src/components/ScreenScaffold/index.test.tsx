// U-04.2 — ScreenScaffold nuevo (anexo §6.1: "Safe area, fondo, scroll
// opcional, keyboard avoidance y padding responsivo").

import React from "react";
import { Dimensions, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ScreenScaffold } from "./index";

// `useSafeAreaInsets` exige un `SafeAreaProvider` ancestro (lanza si no lo
// hay); `initialMetrics` evita depender de la medición nativa async, que
// nunca ocurre en este entorno de pruebas.
const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const withSafeArea = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={INITIAL_METRICS}>{node}</SafeAreaProvider>
);

describe("ScreenScaffold", () => {
  it("renderiza los hijos", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <ScreenScaffold>
            <Text>Contenido</Text>
          </ScreenScaffold>
        )
      );
    });
    expect(tree.root.findAllByType(Text).some((t) => t.props.children === "Contenido")).toBe(true);
    act(() => tree.unmount());
  });

  it("scroll=false envuelve el contenido en View, no ScrollView", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <ScreenScaffold>
            <Text>Contenido</Text>
          </ScreenScaffold>
        )
      );
    });
    expect(tree.root.findAllByType(ScrollView)).toHaveLength(0);
    expect(tree.root.findAllByType(View).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("scroll=true envuelve el contenido sin mostrar indicadores", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <ScreenScaffold scroll>
            <Text>Contenido</Text>
          </ScreenScaffold>
        )
      );
    });
    expect(tree.root.findByType(ScrollView).props).toMatchObject({
      showsVerticalScrollIndicator: false,
      showsHorizontalScrollIndicator: false,
    });
    act(() => tree.unmount());
  });

  // S-09.4 (anexo §7.1 "pull-to-refresh"): forwardea `refreshControl` al
  // `ScrollView` interno — solo tiene efecto con `scroll`, las pantallas
  // que ya scrollean por su cuenta (FlatList/SectionList) siguen recibiendo
  // el suyo directo, como TransactionsListV2.
  it("scroll=true con refreshControl lo pasa al ScrollView interno", () => {
    const refreshControl = <RefreshControl refreshing={false} onRefresh={() => {}} />;
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <ScreenScaffold scroll refreshControl={refreshControl}>
            <Text>Contenido</Text>
          </ScreenScaffold>
        )
      );
    });
    expect(tree.root.findByType(ScrollView).props.refreshControl).toBe(refreshControl);
    act(() => tree.unmount());
  });

  it("renderiza el footer después del contenido sin cambiar el modo de scroll", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <ScreenScaffold footer={<Text>Acción fija</Text>}>
            <Text>Contenido</Text>
          </ScreenScaffold>
        )
      );
    });
    expect(tree.root.findAllByType(ScrollView)).toHaveLength(0);
    const texts = tree.root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toEqual(expect.arrayContaining(["Contenido", "Acción fija"]));
    act(() => tree.unmount());
  });

  it("aplica el inset superior como paddingTop y padding horizontal responsivo (390 px → 24)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <ScreenScaffold>
            <Text>Contenido</Text>
          </ScreenScaffold>
        )
      );
    });
    const [outer, content] = tree.root.findAllByType(View).map((v) => StyleSheet.flatten(v.props.style));
    expect(outer).toMatchObject({ paddingTop: 47 });
    expect(content).toMatchObject({ paddingHorizontal: 24 });
    act(() => tree.unmount());
  });

  it("bajo 360 px de ancho usa el padding horizontal compacto (16)", () => {
    const originalWindow = Dimensions.get("window");
    Dimensions.set({ window: { ...originalWindow, width: 340 } });

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <ScreenScaffold>
            <Text>Contenido</Text>
          </ScreenScaffold>
        )
      );
    });
    const content = tree.root.findAllByType(View)[1];
    expect(StyleSheet.flatten(content.props.style)).toMatchObject({ paddingHorizontal: 16 });
    act(() => tree.unmount());
    Dimensions.set({ window: originalWindow });
  });
});
