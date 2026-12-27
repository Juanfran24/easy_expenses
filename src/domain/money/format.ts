// ADR-0003 (S-04.0): única puerta de entrada/salida entre el entero
// persistido (`amountMinor`) y el texto mostrado/capturado. Usa
// `Intl.NumberFormat` parametrizado por el exponente de la moneda; ninguna
// pantalla nueva debe formatear moneda por concatenación de string (patrón
// legado en `src/utils/index.ts#transformToCurrency`, que sigue vivo solo
// para las pantallas que aún no migran a v2).

import { CurrencyCode, getCurrencyExponent } from "./currency";

const DEFAULT_LOCALE = "es-CO";

// Creating an Intl formatter is slow, and a list needs one amount per row.
const formatters = new Map<string, Intl.NumberFormat>();
const currencyFormatter = (locale: string, currency: CurrencyCode, fractionDigits: number) => {
  const key = `${locale}|${currency}|${fractionDigits}`;
  const formatter = formatters.get(key) ?? new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  formatters.set(key, formatter);
  return formatter;
};

export const formatMoney = (
  amountMinor: number,
  currency: CurrencyCode,
  locale: string = DEFAULT_LOCALE
): string => {
  const exponent = getCurrencyExponent(currency);
  const amount = amountMinor / 10 ** exponent;
  return currencyFormatter(locale, currency, exponent).format(amount);
};

interface Separators {
  group: string;
  decimal: string;
}

// Los separadores de un locale/moneda se leen del propio Intl (no se
// hardcodean), forzando dos decimales en la sonda para exponer siempre un
// token "decimal" aunque la moneda real (p. ej. COP) no muestre centavos.
const getSeparators = (locale: string, currency: CurrencyCode): Separators => {
  const parts = currencyFormatter(locale, currency, 2).formatToParts(1234.5);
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

// Presentación del borrador MIENTRAS se escribe: agrupa la parte entera y
// antepone el símbolo de la moneda, pero no completa decimales ni interpreta
// cada dígito como unidad mínima. `formatMoney` no sirve aquí porque, al
// reformatear en cada tecla, "1" en USD se convertiría en "1,00" y el cursor
// quedaría detrás de los ceros, impidiendo escribir centavos. Conserva el
// separador decimal y los decimales ya escritos (hasta el exponente); el
// valor canónico sigue saliendo de `parseMoneyInput`, nunca de este string.
export const formatMoneyInput = (
  rawInput: string,
  currency: CurrencyCode,
  locale: string = DEFAULT_LOCALE
): string => {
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
  if (!normalized) return "";

  const [wholeRaw, ...decimalParts] = normalized.split(".");
  const whole = Number(wholeRaw || "0");
  const fraction = decimalParts.join("").slice(0, exponent);

  const parts = currencyFormatter(locale, currency, 0).formatToParts(whole);

  let lastNumeric = -1;
  parts.forEach((part, index) => {
    if (part.type === "integer" || part.type === "group") lastNumeric = index;
  });
  const head = parts.slice(0, lastNumeric + 1).map((part) => part.value).join("");
  const tail = parts.slice(lastNumeric + 1).map((part) => part.value).join("");
  const decimalDraft = exponent > 0 && decimalParts.length > 0 ? decimal + fraction : "";

  return `${head}${decimalDraft}${tail}`;
};
