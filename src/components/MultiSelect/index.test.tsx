import React from "react";
import renderer, { act } from "react-test-renderer";
import MultiSelectWithChips from "./index";

const options = [
  { label: "El mismo día", value: "0" },
  { label: "1 día antes", value: "1" },
];

let tree: renderer.ReactTestRenderer;
const onSelectionChange = jest.fn();
const natives = (role: string) => tree.root.findAll(({ type, props }) => typeof type === "string" && props.accessibilityRole === role);

beforeEach(() => {
  jest.useFakeTimers();
  onSelectionChange.mockClear();
  act(() => {
    tree = renderer.create(<MultiSelectWithChips label="Recordatorios" options={options} selectedValues={["1"]} onSelectionChange={onSelectionChange} />);
  });
});
afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); });

it("cada opción es una casilla que dice si está marcada", () => {
  act(() => tree.root.findAll(({ type, props }) => typeof type === "string" && props.accessible === true)[0].props.onClick());
  const boxes = () => natives("checkbox").map(({ props }) => [props.accessibilityLabel, props.accessibilityState.checked]);
  expect(boxes()).toEqual([["El mismo día", false], ["1 día antes", true]]);
  act(() => natives("checkbox")[0].props.onClick());
  expect(boxes()).toEqual([["El mismo día", true], ["1 día antes", true]]);
  expect(onSelectionChange).toHaveBeenLastCalledWith(["1", "0"]);
});

it("el campo dice qué hay elegido y si está abierto", () => {
  const field = () => natives("button").find(({ props }) => props.accessibilityLabel === "Recordatorios")!;
  expect(field().props.accessibilityValue).toEqual({ text: "1 día antes" });
  expect(field().props.accessibilityState).toMatchObject({ expanded: false });
  act(() => field().props.onClick());
  expect(field().props.accessibilityState).toMatchObject({ expanded: true });
  act(() => tree.update(<MultiSelectWithChips label="Recordatorios" options={options} selectedValues={[]} />));
  expect(field().props.accessibilityValue).toEqual({ text: "Sin recordatorios" });
});

it("el botón «x» dice qué quita y se toca más allá del icono, sin invadir la etiqueta vecina", () => {
  const remove = natives("button").find(({ props }) => props.accessibilityLabel.startsWith("Quitar"))!;
  expect(remove.props.accessibilityLabel).toBe("Quitar 1 día antes");
  const icon = 14;
  const { top, bottom, left, right } = remove.props.hitSlop;
  expect(icon + left + right).toBeGreaterThanOrEqual(48);
  expect(icon + top + bottom).toBeGreaterThanOrEqual(36);
  act(() => remove.props.onClick());
  expect(onSelectionChange).toHaveBeenLastCalledWith([]);
});
