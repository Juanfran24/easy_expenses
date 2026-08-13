// S-04.4: AppSwitch no tenía consumidores y su `value`/`onValueChange`
// internos ignoraban las props (estado local propio, siempre arrancaba en
// `false`) — no funcionaba como componente controlado. Estas pruebas
// cubren el arreglo, hecho para el primer consumidor real (`includeInTotal`
// en el formulario de cuentas).

import React from "react";
import { Switch } from "react-native";
import renderer, { act } from "react-test-renderer";
import AppSwitch from "./index";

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
});
