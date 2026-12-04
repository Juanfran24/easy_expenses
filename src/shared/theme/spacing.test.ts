import { spacing, screenPaddingHorizontal, formFieldGap, labelToControlGap } from "./spacing";

describe("spacing", () => {
  it("conserva la escala del anexo y ofrece 2, 6 y 10 para espacios compactos", () => {
    expect(Object.keys(spacing).map(Number)).toEqual([2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48]);
    expect(Object.values(spacing)).toEqual([2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48]);
  });
});

describe("reglas semánticas del anexo §5.3", () => {
  it("padding horizontal de pantalla: 24 en 390–430 px, 16 bajo 360 px", () => {
    expect(screenPaddingHorizontal.regular).toBe(24);
    expect(screenPaddingHorizontal.compact).toBe(16);
    expect(screenPaddingHorizontal.compactBreakpoint).toBe(360);
  });

  it("gap de controles de formulario y de label a control", () => {
    expect(formFieldGap).toBe(20);
    expect(labelToControlGap).toBe(8);
  });
});
