import React from "react";
import renderer, { act } from "react-test-renderer";
import { DateTimeField } from "./index";
import { DateAndTimeFields } from "./DateAndTimeFields";

const render = (onChange = jest.fn()) => {
  let tree!: ReturnType<typeof renderer.create>;
  // 8:07 p. m. on December 22 in Bogotá, already the 23rd in UTC.
  act(() => { tree = renderer.create(<DateAndTimeFields value={new Date("2026-12-23T01:07:00Z")} onChange={onChange} timezone="America/Bogota" />); });
  const field = (label: string) => tree.root.findAllByType(DateTimeField).find((node) => node.props.label === label)!;
  return { tree, field, onChange };
};

it("muestra fecha y hora por separado, en la zona del espacio", () => {
  const { tree } = render();
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain("22 dic. 2026");
  expect(text).toContain("8:07 p. m.");
});

it("cambiar la fecha conserva la hora y cambiar la hora conserva la fecha", () => {
  const { field, onChange } = render();
  act(() => field("Fecha").props.onChange(new Date("2026-12-03T15:00:00Z")));
  expect(onChange.mock.calls[0][0].toISOString()).toBe("2026-12-04T01:07:00.000Z");
  act(() => field("Hora").props.onChange(new Date("2026-12-22T14:30:00Z")));
  expect(onChange.mock.calls[1][0].toISOString()).toBe("2026-12-22T14:30:00.000Z");
});
