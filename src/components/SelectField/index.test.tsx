// U-04.3 — SelectField nuevo. Reemplaza el modal blanco sin búsqueda de
// AppSelect y el posicionamiento manual por coordenadas de AppComboBox
// (anexo §6.4) por un bottom sheet temático anclado por layout.

import React from "react";
import { AccessibilityInfo, Animated, FlatList, Modal, Pressable, StyleSheet, Text, TextInput } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SelectField } from "./index";

let timingSpy: jest.SpyInstance;

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const withSafeArea = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={INITIAL_METRICS}>{node}</SafeAreaProvider>
);

// Desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom —
// ver AppButton/index.test.tsx para el detalle completo de por qué
// `findAllByType(Pressable)` necesita el `.type` interno.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, "setAccessibilityFocus").mockImplementation(() => {});
});

afterAll(() => {
  timingSpy.mockRestore();
  jest.restoreAllMocks();
});

const items = [
  { label: "Efectivo", value: "cash" },
  { label: "Electrónico", value: "electronic" },
];

const manyItems = Array.from({ length: 14 }, (_, i) => ({
  label: `Categoría ${i + 1}`,
  value: `cat-${i + 1}`,
}));

describe("SelectField", () => {
  it("muestra el placeholder cuando no hay valor seleccionado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField label="Tipo de pago" value={null} onChange={jest.fn()} options={items} />
        )
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Selecciona una opción")).toBe(true);
    act(() => tree.unmount());
  });

  it("muestra el label del item seleccionado", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField label="Tipo de pago" value="cash" onChange={jest.fn()} options={items} />
        )
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Efectivo")).toBe(true);
    act(() => tree.unmount());
  });

  it("el sheet está cerrado por defecto y abre al presionar el campo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField label="Tipo de pago" value={null} onChange={jest.fn()} options={items} />
        )
      );
    });
    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    expect(tree.root.findByType(Modal).props.visible).toBe(true);
    act(() => tree.unmount());
  });

  it("seleccionar una opción llama a onChange y cierra el sheet", () => {
    const onChange = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField label="Tipo de pago" value={null} onChange={onChange} options={items} />
        )
      );
    });
    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());

    expect(tree.root.findByType(FlatList).props).toMatchObject({
      showsVerticalScrollIndicator: false,
      showsHorizontalScrollIndicator: false,
    });

    const optionButtons = tree.root
      .findAllByType(PressableType)
      .filter((node) => node.props.accessibilityLabel === "Electrónico");
    act(() => optionButtons[0].props.onPress());

    expect(onChange).toHaveBeenCalledWith("electronic");
    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it("con 12 opciones o menos no muestra buscador", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField label="Categoría" value={null} onChange={jest.fn()} options={items} />
        )
      );
    });
    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it.each([{ state: "lista vacía", options: [] }, { state: "búsqueda sin resultados", options: manyItems }])("muestra la acción final con $state", ({ options }) => {
    const onPress = jest.fn();
    const onChange = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(withSafeArea(
        <SelectField label="Categoría" value={null} options={options} onChange={onChange} footerAction={{ label: "Crear categoría", onPress }} />
      ));
    });
    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    const search = tree.root.findAllByType(TextInput)[0];
    if (search) act(() => search.props.onChangeText("sin coincidencias"));
    const action = tree.root.findAllByType(PressableType).find((node) => node.props.accessibilityLabel === "Crear categoría")!;
    act(() => action.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it("con más de 12 opciones muestra buscador y filtra por texto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField label="Categoría" value={null} onChange={jest.fn()} options={manyItems} />
        )
      );
    });
    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    const search = tree.root.findByType(TextInput);
    act(() => search.props.onChangeText("Categoría 3"));

    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Categoría 3")).toBe(true);
    expect(texts.some((t) => t.props.children === "Categoría 1")).toBe(false);
    act(() => tree.unmount());
  });

  it("muestra el mensaje de sin resultados cuando el filtro no coincide con nada", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField label="Categoría" value={null} onChange={jest.fn()} options={manyItems} />
        )
      );
    });
    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    const search = tree.root.findByType(TextInput);
    act(() => search.props.onChangeText("zzz-no-existe"));

    const texts = tree.root.findAllByType(Text);
    expect(
      texts.some((t) => t.props.children === 'No se encontraron resultados para "zzz-no-existe".')
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("disabled no abre el sheet", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField
            label="Tipo de pago"
            value={null}
            onChange={jest.fn()}
            options={items}
            disabled
          />
        )
      );
    });
    act(() => tree.root.findAllByType(PressableType)[0].props.onPress?.());
    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it("error muestra errorText bajo el campo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        withSafeArea(
          <SelectField
            label="Tipo de pago"
            value={null}
            onChange={jest.fn()}
            options={items}
            error
            errorText="Selecciona un método de pago"
          />
        )
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Selecciona un método de pago")).toBe(true);
    act(() => tree.unmount());
  });

  // What the phone receives, not what the component was given.
  const nativeButton = (tree: renderer.ReactTestRenderer, label: string) =>
    tree.root.find(({ type, props }) => typeof type === "string" && props.accessibilityRole === "button" && props.accessibilityLabel === label);

  it.each([
    ["el valor elegido", "cash", undefined, "Efectivo"],
    ["que aún no hay valor", null, undefined, "Selecciona una opción"],
    ["el texto propio del campo", "cash", "Pago: efectivo", "Pago: efectivo"],
  ])("el lector de pantalla dice %s junto a la etiqueta", (_case, value, displayValue, spoken) => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(withSafeArea(
        <SelectField label="Tipo de pago" value={value} displayValue={displayValue} onChange={jest.fn()} options={items} />
      ));
    });
    expect(nativeButton(tree, "Tipo de pago").props.accessibilityValue.text).toBe(spoken);
    act(() => tree.unmount());
  });

  it("el chip y el buscador se tocan en 48 dp sin cambiar de tamaño", () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(withSafeArea(
        <SelectField chip label="Categoría" value="cat-1" onChange={jest.fn()} options={manyItems} />
      ));
    });
    const chip = nativeButton(tree, "Categoría: Categoría 1");
    const { minHeight } = StyleSheet.flatten(chip.props.style);
    expect(minHeight).toBe(44);
    expect(minHeight + chip.props.hitSlop.top + chip.props.hitSlop.bottom).toBeGreaterThanOrEqual(48);

    act(() => tree.root.findAllByType(PressableType)[0].props.onPress());
    expect(StyleSheet.flatten(tree.root.findByType(TextInput).props.style).minHeight).toBeGreaterThanOrEqual(48);
    act(() => tree.unmount());
  });
});
