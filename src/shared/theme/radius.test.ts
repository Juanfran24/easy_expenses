import { radius } from "./radius";

describe("radius", () => {
  it("solo hay tres curvaturas: campos, tarjetas y paneles", () => {
    expect(radius).toEqual({
      control: 12,
      md: 12,
      surface: 16,
      lg: 16,
      panel: 24,
      full: 9999,
    });
  });
});
