import { radius } from "./radius";

describe("radius", () => {
  it("fija los radios del anexo §5.3", () => {
    expect(radius).toEqual({
      control: 8,
      surface: 12,
      md: 12,
      lg: 16,
      xl: 20,
      full: 9999,
    });
  });
});
