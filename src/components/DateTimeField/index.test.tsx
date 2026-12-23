import React from "react";
import { ActivityIndicator, Platform, Pressable, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { DateTimeField } from "./index";

// Desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom —
// ver AppButton/index.test.tsx para el detalle completo de por qué
// `findByType(Pressable)` necesita el `.type` interno.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

describe("DateTimeField", () => {
  it("muestra el placeholder por defecto cuando value es null (variant date)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField label="Fecha de vencimiento" value={null} onChange={jest.fn()} />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Seleccionar fecha")).toBe(true);
    act(() => tree.unmount());
  });

  it("cada variante muestra su valor en la zona indicada", () => {
    const value = new Date("2026-12-23T01:07:00Z");
    const shown = (variant: "date" | "time") => {
      let tree!: ReturnType<typeof renderer.create>;
      act(() => {
        tree = renderer.create(<DateTimeField label="Campo" value={value} onChange={jest.fn()} variant={variant} timezone="America/Bogota" />);
      });
      return tree.root.findAllByType(Text).map((node) => node.props.children);
    };
    expect(shown("date")).toContain("22 dic. 2026");
    expect(shown("time")).toContain("8:07 p. m.");
  });

  it("el picker nativo no se muestra hasta presionar el campo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<DateTimeField label="Fecha" value={null} onChange={jest.fn()} />);
    });
    expect(tree.root.findAllByProps({ mode: "date" })).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("variant=date: abre el picker en modo date y onChange recibe la fecha elegida", () => {
    const onChange = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<DateTimeField label="Fecha" value={null} onChange={onChange} />);
    });
    act(() => tree.root.findByType(PressableType).props.onPress());
    const picker = tree.root.findAllByProps({ mode: "date" })[0];
    const chosen = new Date("2026-05-01T00:00:00.000Z");
    expect(picker.props.onChange).toBeUndefined();
    expect(picker.props.display).toBe(Platform.OS === "ios" ? "spinner" : "default");
    act(() => picker.props.onValueChange({ nativeEvent: { timestamp: chosen.getTime(), utcOffset: 0 } }, chosen));

    expect(onChange).toHaveBeenCalledWith(chosen);
    expect(tree.root.findAllByProps({ mode: "date" })).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("variant=time abre el reloj en la zona del espacio", () => {
    const onChange = jest.fn();
    const value = new Date("2026-12-23T01:07:00Z");
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<DateTimeField label="Hora" value={value} onChange={onChange} variant="time" timezone="America/Bogota" />);
    });
    act(() => tree.root.findByType(PressableType).props.onPress());
    const picker = tree.root.findAllByProps({ mode: "time" })[0];
    expect(picker.props.value).toBe(value);
    expect(picker.props.timeZoneName).toBe("America/Bogota");
    act(() => tree.unmount());
  });

  it("cancelar el picker no llama a onChange y cierra el picker", () => {
    const onChange = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<DateTimeField label="Fecha" value={null} onChange={onChange} />);
    });
    act(() => tree.root.findByType(PressableType).props.onPress());
    const picker = tree.root.findAllByProps({ mode: "date" })[0];
    act(() => picker.props.onDismiss());

    expect(onChange).not.toHaveBeenCalled();
    expect(tree.root.findAllByProps({ mode: "date" })).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("disabled no abre el picker", () => {
    const onChange = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField label="Fecha" value={null} onChange={onChange} disabled />
      );
    });
    act(() => tree.root.findByType(PressableType).props.onPress?.());
    expect(tree.root.findAllByProps({ mode: "date" })).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("loading muestra un ActivityIndicator en vez del ícono de calendario", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField label="Fecha" value={null} onChange={jest.fn()} loading />
      );
    });
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("error muestra errorText en vez de helperText", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField
          label="Fecha"
          value={null}
          onChange={jest.fn()}
          error
          errorText="Selecciona una fecha válida"
          helperText="Fecha en la que vence el pago"
        />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Selecciona una fecha válida")).toBe(true);
    expect(texts.some((t) => t.props.children === "Fecha en la que vence el pago")).toBe(false);
    act(() => tree.unmount());
  });
});
