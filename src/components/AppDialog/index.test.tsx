import React from "react";
import { Modal } from "react-native";
import renderer, { act } from "react-test-renderer";

import { AppButton } from "../AppButton";
import { AppDialog, AppDialogHost } from "./index";

const mockDimensions = jest.fn();
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => mockDimensions() }));
const setTextSize = (fontScale: number) => mockDimensions.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
beforeEach(() => setTextSize(1));

const setup = () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<AppDialogHost />); });
  const buttons = () => tree.root.findAllByType(AppButton).map((button) => button.props.title);
  const press = (title: string) => act(() => tree.root.findAllByType(AppButton).find((button) => button.props.title === title)!.props.onPress());
  const back = () => act(() => tree.root.findByType(Modal).props.onRequestClose?.());
  return { buttons, press, back };
};

it("un aviso sencillo trae un botón y se cierra también con atrás", () => {
  const { buttons, back } = setup();
  act(() => AppDialog.alert("Falta un dato", "Elige una cuenta."));
  expect(buttons()).toEqual(["Entendido"]);
  back();
  expect(buttons()).toEqual([]);
});

it("con una acción corta pone cancelar primero; con varias, cancelar queda al final", () => {
  const { buttons, press } = setup();
  act(() => AppDialog.alert("Eliminar", undefined, [{ text: "Cancelar", style: "cancel" }, { text: "Eliminar", style: "destructive" }]));
  expect(buttons()).toEqual(["Cancelar", "Eliminar"]);
  press("Cancelar");
  act(() => AppDialog.alert("Cambio", undefined, [{ text: "Cancelar", style: "cancel" }, { text: "Solo futuras" }, { text: "También la próxima" }]));
  expect(buttons()).toEqual(["Solo futuras", "También la próxima", "Cancelar"]);
  press("Cancelar");
});

it("con texto grande apila los botones, con la acción principal arriba", () => {
  setTextSize(2);
  const { buttons, press } = setup();
  act(() => AppDialog.alert("Eliminar", undefined, [{ text: "Cancelar", style: "cancel" }, { text: "Eliminar", style: "destructive" }]));
  expect(buttons()).toEqual(["Eliminar", "Cancelar"]);
  press("Cancelar");
});

it("una acción puede abrir la siguiente pregunta", () => {
  const { buttons, press } = setup();
  const done = jest.fn();
  act(() => AppDialog.alert("Uno", undefined, [{ text: "Seguir", onPress: () => AppDialog.alert("Dos", undefined, [{ text: "Listo", onPress: done }]) }]));
  press("Seguir");
  expect(buttons()).toEqual(["Listo"]);
  press("Listo");
  expect(done).toHaveBeenCalledTimes(1);
  expect(buttons()).toEqual([]);
});

it("atrás no elige por la persona cuando hay varias opciones sin cancelar", () => {
  const { buttons, back, press } = setup();
  const pick = jest.fn();
  act(() => AppDialog.alert("Elige", undefined, [{ text: "A", onPress: pick }, { text: "B", onPress: pick }]));
  back();
  expect(pick).not.toHaveBeenCalled();
  expect(buttons()).toEqual(["A", "B"]);
  press("A");
});
