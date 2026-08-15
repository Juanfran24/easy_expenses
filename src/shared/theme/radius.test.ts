import { radius } from "./radius";

describe("radius", () => {
  it("fija los radios del anexo §5.3", () => {
    expect(radius).toEqual({
      control: 8,
      surface: 12,
      full: 9999,
    });
  });
});
