import { formatMoney, formatMoneyInput, parseMoneyInput } from "./format";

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

describe("formatMoneyInput — borrador en vivo, sin completar decimales", () => {
  it("COP: agrega el símbolo y agrupa los miles mientras se escribe", () => {
    expect(formatMoneyInput("35000", "COP")).toContain("$");
    expect(formatMoneyInput("35000", "COP")).toContain("35.000");
  });

  it("acepta un valor ya formateado y lo vuelve a agrupar", () => {
    expect(formatMoneyInput("$ 1.234.567", "COP")).toContain("1.234.567");
  });

  it("vacío o sin dígitos devuelve vacío, no un cero inventado", () => {
    expect(formatMoneyInput("", "COP")).toBe("");
    expect(formatMoneyInput("abc", "COP")).toBe("");
  });

  it("COP: descarta la parte decimal porque el exponente es 0", () => {
    expect(formatMoneyInput("12,5", "COP")).not.toContain(",");
  });

  it("USD: conserva el decimal incompleto en vez de completarlo con ceros", () => {
    expect(formatMoneyInput("1,5", "USD")).toMatch(/1,5$/);
    expect(formatMoneyInput("1,", "USD")).toMatch(/1,$/);
  });

  it("USD: trunca los decimales que exceden el exponente", () => {
    expect(formatMoneyInput("1234,567", "USD")).toContain("1.234,56");
  });

  it("quita ceros a la izquierda", () => {
    expect(formatMoneyInput("007", "COP")).not.toContain("007");
  });

  it("sigue siendo parseable por parseMoneyInput", () => {
    expect(parseMoneyInput(formatMoneyInput("35000", "COP"), "COP")).toBe(35000);
    expect(parseMoneyInput(formatMoneyInput("1234,56", "USD"), "USD")).toBe(123456);
  });
});
