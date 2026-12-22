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
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";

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

  // Tarjeta de BankAlertDetection, grupos opcionales y degradado de los formularios.
  const surfaces = [darkTheme.colors.surfaceCard, darkTheme.colors.surfaceElevated, ...immersiveGradient];

  it("la pista apagada contrasta al menos 3:1 con cada fondo donde se usa (WCAG 1.4.11)", () => {
    const { off } = rendered(false);
    // El cálculo de contraste ignora la transparencia: solo vale con un color opaco.
    expect(off).toMatch(/^#[0-9A-F]{6}$/i);
    for (const surface of surfaces) {
      expect(getContrastRatio(off, surface)).toBeGreaterThanOrEqual(3);
    }
  });

  it("el pulgar se distingue de la pista y encendido no se confunde con apagado", () => {
    const off = rendered(false);
    const on = rendered(true);
    expect(getContrastRatio(off.thumb, off.off)).toBeGreaterThanOrEqual(3);
    expect(getContrastRatio(on.thumb, on.on)).toBeGreaterThanOrEqual(3);
    // Ningún token llega a 3:1 entre las dos pistas y a la vez contra todos los
    // fondos; este es el mínimo del par elegido. La posición del pulgar completa la señal.
    expect(getContrastRatio(off.off, on.on)).toBeGreaterThanOrEqual(1.9);
  });

  it("iOS pinta el mismo color apagado", () => {
    const { off, ios } = rendered(false);
    expect(ios).toBe(off);
  });
});
