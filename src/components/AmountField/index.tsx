import React, { useEffect, useState } from "react";
import { TextField } from "../TextField";
import { CurrencyCode, formatMoney, parseMoneyInput } from "@/src/domain/money";

export interface AmountFieldProps {
  label: string;
  // `null` = campo vacío, nunca 0 disfrazado de "sin monto" (ADR-0003: 0 es
  // un saldo válido, no la ausencia de un valor capturado).
  amountMinor: number | null;
  currency: CurrencyCode;
  onChangeAmount: (amountMinor: number | null) => void;
  // Mismo default que domain/money/format.ts. La ficha pide "locale del
  // espacio" pero `Space` (src/models/Space.ts) hoy solo declara
  // `baseCurrency`/`timezone`, no `locale` — ver pendiente en el cierre de
  // sesión. Se deja como prop para que el caller lo inyecte en cuanto exista.
  locale?: string;
  helperText?: string;
  errorText?: string;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  testID?: string;
}

const DEFAULT_LOCALE = "es-CO";

// Anexo §6.1: "Edición en unidad canónica, formato visual y moneda
// derivada". `onChangeAmount` siempre entrega el entero canónico (o null),
// nunca la cadena formateada (§7.2: "Guardar el valor canónico, no la
// cadena formateada") — se apoya en `formatMoney`/`parseMoneyInput`
// (ADR-0003), la única puerta de conversión ya probada, en vez de
// reimplementar el parseo de moneda en la capa de UI.
export const AmountField = ({
  label,
  amountMinor,
  currency,
  onChangeAmount,
  locale = DEFAULT_LOCALE,
  helperText,
  errorText,
  error,
  disabled,
  readOnly,
  loading,
  testID,
}: AmountFieldProps) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draftText, setDraftText] = useState<string>(() =>
    amountMinor === null ? "" : formatMoney(amountMinor, currency, locale)
  );

  useEffect(() => {
    if (isFocused) return;
    setDraftText(amountMinor === null ? "" : formatMoney(amountMinor, currency, locale));
  }, [amountMinor, currency, locale, isFocused]);

  const handleChangeText = (text: string) => {
    setDraftText(text);
    if (text.trim() === "") {
      onChangeAmount(null);
      return;
    }
    const parsed = parseMoneyInput(text, currency, locale);
    onChangeAmount(Number.isNaN(parsed) ? null : parsed);
  };

  return (
    <TextField
      testID={testID}
      label={label}
      value={draftText}
      onChangeText={handleChangeText}
      type="decimal"
      suffix={currency}
      helperText={helperText}
      errorText={errorText}
      error={error}
      disabled={disabled}
      readOnly={readOnly}
      loading={loading}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    />
  );
};

export default AmountField;
