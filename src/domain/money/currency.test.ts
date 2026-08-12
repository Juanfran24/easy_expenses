import {
  getCurrencyExponent,
  isValidCurrencyCode,
  SUPPORTED_CURRENCIES,
} from "./currency";

describe("isValidCurrencyCode — ADR-0003", () => {
  it("acepta las monedas soportadas en v1 (las que ya ofrece Configuración)", () => {
    expect(isValidCurrencyCode("COP")).toBe(true);
    expect(isValidCurrencyCode("USD")).toBe(true);
    expect(isValidCurrencyCode("EUR")).toBe(true);
  });

  it("rechaza un código que no está en la tabla soportada", () => {
    expect(isValidCurrencyCode("XXX")).toBe(false);
  });

  it("rechaza variantes de minúsculas: ISO 4217 es estrictamente mayúsculas", () => {
    expect(isValidCurrencyCode("cop")).toBe(false);
  });

  it("rechaza cadena vacía", () => {
    expect(isValidCurrencyCode("")).toBe(false);
  });
});

describe("getCurrencyExponent — plan §9: COP=0, monedas con centavos=2", () => {
  it("COP tiene exponente 0 (sin decimales)", () => {
    expect(getCurrencyExponent("COP")).toBe(0);
  });

  it("USD y EUR tienen exponente 2", () => {
    expect(getCurrencyExponent("USD")).toBe(2);
    expect(getCurrencyExponent("EUR")).toBe(2);
  });

  it("lanza error para una moneda no soportada, sin adivinar un exponente por defecto", () => {
    expect(() => getCurrencyExponent("XXX")).toThrow(/XXX/);
  });
});

describe("SUPPORTED_CURRENCIES", () => {
  it("cubre exactamente las tres monedas que hoy ofrece Configuración", () => {
    expect(Object.keys(SUPPORTED_CURRENCIES).sort()).toEqual(["COP", "EUR", "USD"]);
  });
});
