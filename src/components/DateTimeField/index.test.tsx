// U-04.3 — DateTimeField nuevo. Arregla el locale fijo "es-ES" y añade la
// variante fecha-hora que AppDateField no tenía (anexo §6.4).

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

  it("variant=datetime usa un placeholder distinto por defecto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField label="Recordatorio" value={null} onChange={jest.fn()} variant="datetime" />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Seleccionar fecha y hora")).toBe(true);
    act(() => tree.unmount());
  });

  it("formatea con el locale recibido, no con 'es-ES' fijo", () => {
    const value = new Date("2026-03-15T00:00:00.000Z");
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField label="Fecha" value={value} onChange={jest.fn()} locale="en-US" />
      );
    });
    const expected = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(value);
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === expected)).toBe(true);
    act(() => tree.unmount());
  });

  it("con timezone y variant=datetime muestra la abreviatura del huso junto al valor", () => {
    const value = new Date("2026-03-15T14:30:00.000Z");
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField
          label="Recordatorio"
          value={value}
          onChange={jest.fn()}
          variant="datetime"
          locale="es-CO"
          timezone="America/Bogota"
        />
      );
    });
    const tzLabel = new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      timeZoneName: "short",
    })
      .formatToParts(value)
      .find((part) => part.type === "timeZoneName")?.value;
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => typeof t.props.children === "string" && t.props.children.includes(tzLabel!))).toBe(
      true
    );
    act(() => tree.unmount());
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

  it("variant=datetime: encadena paso fecha → paso hora y combina ambos en un solo onChange", () => {
    const onChange = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <DateTimeField label="Recordatorio" value={null} onChange={onChange} variant="datetime" />
      );
    });
    act(() => tree.root.findByType(PressableType).props.onPress());

    const datePicker = tree.root.findAllByProps({ mode: "date" })[0];
    const chosenDate = new Date(2026, 4, 1); // 1 de mayo de 2026, hora local
    act(() => datePicker.props.onValueChange({}, chosenDate));

    // Tras el paso de fecha, debe mostrarse el paso de hora, no cerrar.
    expect(onChange).not.toHaveBeenCalled();
    const timePicker = tree.root.findAllByProps({ mode: "time" })[0];
    expect(timePicker).toBeTruthy();

    const chosenTime = new Date(2000, 0, 1, 14, 30); // solo importa hora:minuto
    expect(timePicker.props.value).toEqual(chosenDate);
    act(() => timePicker.props.onValueChange({}, chosenTime));

    expect(onChange).toHaveBeenCalledTimes(1);
    const combined: Date = onChange.mock.calls[0][0];
    expect(combined.getFullYear()).toBe(2026);
    expect(combined.getMonth()).toBe(4);
    expect(combined.getDate()).toBe(1);
    expect(combined.getHours()).toBe(14);
    expect(combined.getMinutes()).toBe(30);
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

  it("cancelar la hora descarta la fecha provisional y permite reiniciar desde la fecha original", () => {
    const onChange = jest.fn();
    const original = new Date(2026, 4, 1, 9);
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<DateTimeField label="Fecha" value={original} onChange={onChange} variant="datetime" />);
    });
    act(() => tree.root.findByType(PressableType).props.onPress());
    act(() => tree.root.findAllByProps({ mode: "date" })[0].props.onValueChange({}, new Date(2026, 4, 2)));
    act(() => tree.root.findAllByProps({ mode: "time" })[0].props.onDismiss());
    expect(onChange).not.toHaveBeenCalled();
    expect(tree.root.findAllByProps({ mode: "time" })).toHaveLength(0);
    act(() => tree.root.findByType(PressableType).props.onPress());
    expect(tree.root.findAllByProps({ mode: "date" })[0].props.value).toEqual(original);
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
