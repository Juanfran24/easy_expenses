// S-04.4: AppSwitch no tenía consumidores y su `value`/`onValueChange`
// internos ignoraban las props (estado local propio, siempre arrancaba en
// `false`) — no funcionaba como componente controlado. Estas pruebas
// cubren el arreglo, hecho para el primer consumidor real (`includeInTotal`
// en el formulario de cuentas).

import React from "react";
import { Switch } from "react-native";
import renderer, { act } from "react-test-renderer";
import AppSwitch from "./index";
import { getContrastRatio } from "@/src/shared/theme/colors";
import { darkTheme } from "@/src/shared/theme/semantic";

describe("AppSwitch", () => {
  it("refleja el `value` recibido por props, no un estado interno propio", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppSwitch label="Incluir en el total" value={true} />);
    });

    expect(tree.root.findByType(Switch).props.value).toBe(true);
    act(() => tree.unmount());
  });

  it("notifica el nuevo valor vía onValueChange, sin manejarlo internamente", () => {
    const onValueChange = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppSwitch label="Incluir en el total" value={false} onValueChange={onValueChange} />
      );
    });

    act(() => {
      tree.root.findByType(Switch).props.onValueChange(true);
    });

    expect(onValueChange).toHaveBeenCalledWith(true);
    // El propio componente no cambia su render sin que el padre actualice
    // `value` — sigue en `false` porque nadie lo hizo todavía.
    expect(tree.root.findByType(Switch).props.value).toBe(false);
    act(() => tree.unmount());
  });

  it("se anuncia con su etiqueta, o con un nombre más completo si lo recibe", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<AppSwitch label="BBVA" />); });
    expect(tree.root.findByType(Switch).props.accessibilityLabel).toBe("BBVA");
    act(() => tree.update(<AppSwitch label="BBVA" accessibilityLabel="BBVA, En pruebas" />));
    expect(tree.root.findByType(Switch).props.accessibilityLabel).toBe("BBVA, En pruebas");
    act(() => tree.unmount());
  });

  // Colores tal como llegan al Switch nativo, para que un cambio de token se note aquí.
  const rendered = (value: boolean) => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppSwitch label="Incluir en el total" value={value} />);
    });
    const props = tree.root.findByType(Switch).props;
    act(() => tree.unmount());
    return {
      off: props.trackColor.false as string,
      on: props.trackColor.true as string,
      thumb: props.thumbColor as string,
      ios: props.ios_backgroundColor as string,
    };
  };

  // Fondo de la app, tarjetas y hojas o degradado de los formularios.
  const surfaces = [darkTheme.colors.surfaceBase, darkTheme.colors.surfaceCard, darkTheme.colors.surfaceElevated];

  // El cálculo de contraste ignora la transparencia: solo vale con colores opacos.
  const contrast = (a: string, b: string) => {
    for (const color of [a, b]) expect(color).toMatch(/^#[0-9A-F]{6}$/i);
    return getContrastRatio(a, b);
  };
  const black = "#000000";

  it("el pulgar apagado identifica el control: 3:1 con los fondos y con su pista (WCAG 1.4.11)", () => {
    const { off, thumb } = rendered(false);
    for (const background of [...surfaces, off]) {
      expect(contrast(thumb, background)).toBeGreaterThanOrEqual(3);
    }
  });

  it("la pista encendida contrasta 3:1 con los fondos y es más clara que la apagada", () => {
    const { off } = rendered(false);
    const { on } = rendered(true);
    for (const surface of surfaces) {
      expect(contrast(on, surface)).toBeGreaterThanOrEqual(3);
    }
    // Contra negro, más contraste equivale a más luminancia.
    expect(contrast(on, black)).toBeGreaterThan(contrast(off, black));
  });

  it("iOS pinta el mismo color apagado", () => {
    const { off, ios } = rendered(false);
    expect(ios).toBe(off);
  });
});
