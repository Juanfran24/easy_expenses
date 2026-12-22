import { describeMaskedMoney, formatMoney, hasMaskedMoney, maskMoney } from "./index";

describe("maskMoney", () => {
  it("escribe siempre lo mismo, sea cual sea el monto", () => {
    expect(maskMoney(5, "COP")).toBe("$\u00a0••••••");
    expect(maskMoney(0, "COP")).toBe(maskMoney(987_654_321, "COP"));
  });

  it("conserva el signo de un saldo negativo y la moneda", () => {
    expect(maskMoney(-5_000, "COP")).toBe("-$\u00a0••••••");
    expect(maskMoney(123_45, "USD")).toBe(formatMoney(0, "USD").replace("0,00", "••••••"));
  });
});

describe("describeMaskedMoney", () => {
  it.each([
    [maskMoney(1, "COP"), "monto oculto"],
    [maskMoney(1, "USD"), "monto oculto"],
    [`-${maskMoney(1, "COP")}`, "-monto oculto"],
    [`Gastado: ${maskMoney(1, "COP")} de ${maskMoney(2, "COP")}.`, "Gastado: monto oculto de monto oculto."],
    ["Gastado: $ 5.000", "Gastado: $ 5.000"],
  ])("lee «%s» como «%s»", (text, spoken) => expect(describeMaskedMoney(text)).toBe(spoken));

  it("distingue un texto con montos ocultos", () => {
    expect(hasMaskedMoney(maskMoney(1, "COP"))).toBe(true);
    expect(hasMaskedMoney(formatMoney(1, "COP"))).toBe(false);
  });
});
