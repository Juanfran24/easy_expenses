import { formatMoney, parseMoneyInput } from "./format";

describe("formatMoney — Intl, nunca concatenación (plan §9.1, ADR-0003)", () => {
  it("formatea COP sin decimales (exponente 0)", () => {
    expect(formatMoney(150000, "COP")).toContain("150.000");
    expect(formatMoney(150000, "COP")).not.toMatch(/[,.]00\b/);
  });

  it("formatea USD con dos decimales (exponente 2), dividiendo la unidad mínima", () => {
    // 123456 centavos == 1234.56 USD
    expect(formatMoney(123456, "USD")).toContain("1.234,56");
  });

  it("formatea EUR con dos decimales", () => {
    expect(formatMoney(50, "EUR")).toContain("0,50");
  });

  it("formatea cero explícitamente (saldo, no monto de movimiento)", () => {
    expect(formatMoney(0, "COP")).toContain("0");
  });

  it("lanza error para una moneda no soportada, no formatea con exponente adivinado", () => {
    expect(() => formatMoney(1000, "XXX")).toThrow(/XXX/);
  });
});

describe("parseMoneyInput — inverso de formatMoney, nunca persiste el string formateado", () => {
  it("COP: descarta separadores de miles y símbolo, sin buscar decimales", () => {
    expect(parseMoneyInput("$ 150.000 COP", "COP")).toBe(150000);
  });

  it("USD: toma el último separador como decimal (formato es-CO: coma decimal)", () => {
    expect(parseMoneyInput("US$ 1.234,56", "USD")).toBe(123456);
  });

  it("acepta un locale explícito para leer otra convención (en-US: punto decimal, coma de miles)", () => {
    expect(parseMoneyInput("$1,234.56", "USD", "en-US")).toBe(123456);
  });

  it("EUR: sin parte decimal explícita completa con ceros hasta el exponente", () => {
    expect(parseMoneyInput("1.234", "EUR")).toBe(123400);
  });

  it("EUR: una sola cifra decimal se completa con cero hasta el exponente", () => {
    expect(parseMoneyInput("1,9", "EUR")).toBe(190);
  });

  it("EUR: trunca dígitos decimales que exceden el exponente de la moneda", () => {
    expect(parseMoneyInput("1,999", "EUR")).toBe(199);
  });

  it("devuelve NaN si no hay ningún dígito", () => {
    expect(parseMoneyInput("abc", "USD")).toBeNaN();
    expect(parseMoneyInput("", "COP")).toBeNaN();
  });

  it("es la inversa exacta de formatMoney para varios montos y monedas", () => {
    const cases: [number, string][] = [
      [1, "COP"],
      [150000, "COP"],
      [1, "USD"],
      [123456, "USD"],
      [50, "EUR"],
    ];
    for (const [amountMinor, currency] of cases) {
      const formatted = formatMoney(amountMinor, currency);
      expect(parseMoneyInput(formatted, currency)).toBe(amountMinor);
    }
  });
});
