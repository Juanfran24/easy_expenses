// ADR-0003 (S-04.0): única puerta de entrada/salida entre el entero
// persistido (`amountMinor`) y el texto mostrado/capturado. Usa
// `Intl.NumberFormat` parametrizado por el exponente de la moneda; ninguna
// pantalla nueva debe formatear moneda por concatenación de string (patrón
// legado en `src/utils/index.ts#transformToCurrency`, que sigue vivo solo
// para las pantallas que aún no migran a v2).

import { CurrencyCode, getCurrencyExponent } from "./currency";

const DEFAULT_LOCALE = "es-CO";

export const formatMoney = (
  amountMinor: number,
  currency: CurrencyCode,
  locale: string = DEFAULT_LOCALE
): string => {
  const exponent = getCurrencyExponent(currency);
  const amount = amountMinor / 10 ** exponent;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(amount);
};

interface Separators {
  group: string;
  decimal: string;
}

// Los separadores de un locale/moneda se leen del propio Intl (no se
// hardcodean), forzando dos decimales en la sonda para exponer siempre un
// token "decimal" aunque la moneda real (p. ej. COP) no muestre centavos.
const getSeparators = (locale: string, currency: CurrencyCode): Separators => {
  const parts = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).formatToParts(1234.5);
  return {
    group: parts.find((part) => part.type === "group")?.value ?? ",",
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
  };
};

// Inverso de formatMoney para el mismo locale/moneda. Descarta símbolo de
// moneda, separador de miles y cualquier otro carácter; conserva dígitos y
// el separador decimal del locale. Si la moneda no tiene decimales
// (exponente 0), cualquier parte decimal escrita se ignora. Nunca se
// persiste el string formateado (plan §9.1) — este es el único punto que
// lo convierte de vuelta a `amountMinor`.
export const parseMoneyInput = (
  rawInput: string,
  currency: CurrencyCode,
  locale: string = DEFAULT_LOCALE
): number => {
  const exponent = getCurrencyExponent(currency);
  const { group, decimal } = getSeparators(locale, currency);

  let normalized = "";
  for (const char of rawInput) {
    if (char >= "0" && char <= "9") {
      normalized += char;
    } else if (char === decimal && char !== group) {
      normalized += ".";
    }
  }
  if (!normalized) return NaN;

  const [wholePartRaw, ...decimalParts] = normalized.split(".");
  const fractionRaw = decimalParts.join("");
  const wholePart = wholePartRaw || "0";
  const fractionPart = (fractionRaw + "0".repeat(exponent)).slice(0, exponent);

  return parseInt(wholePart + fractionPart, 10);
};
