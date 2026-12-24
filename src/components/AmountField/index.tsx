import React, { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Typography from "../Typography";
import { TextField } from "../TextField";
import { CurrencyCode, formatMoney, formatMoneyInput, parseMoneyInput } from "@/src/domain/money";
import { color } from "@/src/shared/theme/colors";
import { darkTheme } from "@/src/shared/theme/semantic";
import { useKeyboardField } from "@/src/components/KeyboardForm";

export interface AmountFieldProps {
  label: string;
  // `null` = campo vacío, nunca 0 disfrazado de "sin monto" (ADR-0003: 0 es
  // un saldo válido, no la ausencia de un valor capturado).
  amountMinor: number | null;
  currency: CurrencyCode;
  onChangeAmount: (amountMinor: number | null) => void;
  onFocus?: () => void;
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
  appearance?: "default" | "hero" | "prominent";
  /** Only for `hero`. */
  autoFocus?: boolean;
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
  onFocus,
  locale = DEFAULT_LOCALE,
  helperText,
  errorText,
  error,
  disabled,
  readOnly,
  loading,
  testID,
  appearance = "default",
  autoFocus,
}: AmountFieldProps) => {
  const keyboardField = useKeyboardField();
  const [isFocused, setIsFocused] = useState(false);
  const [draftText, setDraftText] = useState<string>(() =>
    amountMinor === null ? "" : formatMoney(amountMinor, currency, locale)
  );

  useEffect(() => {
    if (isFocused) return;
    setDraftText(amountMinor === null ? "" : formatMoney(amountMinor, currency, locale));
  }, [amountMinor, currency, locale, isFocused]);

  const handleChangeText = (text: string) => {
    const parsed = parseMoneyInput(text, currency, locale);
    if (Number.isNaN(parsed)) {
      setDraftText("");
      onChangeAmount(null);
      return;
    }
    // Formatea el borrador en vivo (símbolo y separador de miles) sin perder
    // el valor canónico ni los decimales que el usuario aún está escribiendo.
    setDraftText(formatMoneyInput(text, currency, locale));
    onChangeAmount(parsed);
  };

  // An empty hero shows «$ 0» as real text, so tapping selects it and typing replaces it.
  // The value stays null until the user types: forms still ask for an amount.
  const zeroText = formatMoneyInput("0", currency, locale);
  const heroText = draftText || zeroText;
  const handleHeroChange = (text: string) => {
    // A digit typed before that zero must not turn a 5 into 50.
    const beforeZero = heroText === zeroText && text.length === zeroText.length + 1 && text.endsWith("0");
    handleChangeText(beforeZero ? text.slice(0, -1) : text);
  };

  const handleFocus = () => {
    setIsFocused(true);
    onFocus?.();
  };

  const editable = !disabled && !readOnly && !loading;

  if (appearance === "hero") return <View ref={keyboardField.fieldRef} collapsable={false} style={styles.hero}>
    <Typography.Caption importantForAccessibility="no" accessibilityElementsHidden styles={styles.label}>{label} en {currency}</Typography.Caption>
      <TextInput
        ref={keyboardField.inputRef}
        testID={testID}
        value={heroText}
        onChangeText={handleHeroChange}
        keyboardType="decimal-pad"
        inputMode="decimal"
        editable={editable}
        autoFocus={autoFocus}
        onFocus={() => { keyboardField.onFocus(); handleFocus(); }}
        onBlur={() => setIsFocused(false)}
        accessibilityLabel={`${label}, ${currency}`}
        accessibilityHint={errorText ?? helperText}
        accessibilityState={{ disabled: !!disabled }}
        selectionColor={color.brand}
        selectTextOnFocus={!amountMinor}
        style={styles.amount}
      />
    {errorText || helperText ? <Typography.Caption accessibilityLiveRegion={errorText ? "polite" : "none"} styles={{ color: errorText ? darkTheme.colors.dangerText : color.textSecondary, textAlign: "center" }}>{errorText ?? helperText}</Typography.Caption> : null}
  </View>;

  return (
    <TextField
      testID={testID}
      label={label}
      value={draftText}
      onChangeText={handleChangeText}
      type="decimal"
      appearance={appearance}
      placeholder={appearance === "prominent" ? "0" : undefined}
      suffix={currency}
      helperText={helperText}
      errorText={errorText}
      error={error}
      disabled={disabled}
      readOnly={readOnly}
      loading={loading}
      onFocus={handleFocus}
      onBlur={() => setIsFocused(false)}
    />
  );
};

export default AmountField;

const styles = StyleSheet.create({
  hero: { alignItems: "stretch", gap: 0, paddingVertical: 4 },
  label: { color: color.textSecondary, textAlign: "center" },
  amount: { minHeight: 64, color: color.textPrimary, fontFamily: "Figtree_Bold", fontSize: 40, lineHeight: 48, letterSpacing: -0.8, textAlign: "center", fontVariant: ["tabular-nums"], paddingVertical: 8, paddingHorizontal: 0 },
});
