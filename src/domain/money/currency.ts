// ADR-0003 (S-04.0): representación de dinero como entero en unidad mínima.
// El plan (§9) declara `CurrencyCode` como `string` validado contra ISO 4217
// en runtime; esta tabla es esa validación. V1 solo necesita cubrir las
// monedas que ya ofrece Configuración (`src/screens/Configuration/index.tsx`)
// — extensible sin tocar el resto del dominio.

export type CurrencyCode = string;

interface CurrencyDefinition {
  /** Posiciones decimales de la unidad mínima. COP = 0, monedas con centavos = 2. */
  exponent: number;
}

export const SUPPORTED_CURRENCIES: Readonly<Record<string, CurrencyDefinition>> = {
  COP: { exponent: 0 },
  USD: { exponent: 2 },
  EUR: { exponent: 2 },
};

export const isValidCurrencyCode = (code: string): boolean =>
  Object.prototype.hasOwnProperty.call(SUPPORTED_CURRENCIES, code);

export const getCurrencyExponent = (currency: CurrencyCode): number => {
  const definition = SUPPORTED_CURRENCIES[currency];
  if (!definition) {
    throw new Error(
      `Moneda no soportada: "${currency}". Monedas válidas: ${Object.keys(
        SUPPORTED_CURRENCIES
      ).join(", ")}.`
    );
  }
  return definition.exponent;
};
