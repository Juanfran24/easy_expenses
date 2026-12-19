import React, { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Typography from "../Typography";
import { TextField } from "../TextField";
import { CurrencyCode, formatMoney, formatMoneyInput, parseMoneyInput } from "@/src/domain/money";
import { color } from "@/src/shared/theme/colors";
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

  const handleFocus = () => {
    setIsFocused(true);
    onFocus?.();
  };

  const editable = !disabled && !readOnly && !loading;
  const showCenteredCaret = isFocused && editable && draftText === "";

  if (appearance === "hero") return <View ref={keyboardField.fieldRef} collapsable={false} style={styles.hero}>
    <View style={styles.heroLabel}>
      <Typography.Caption importantForAccessibility="no" accessibilityElementsHidden styles={styles.currency}>{currency}</Typography.Caption>
      <Typography.BodyMedium styles={styles.label}>{label}</Typography.BodyMedium>
    </View>
    <View>
      <TextInput
        ref={keyboardField.inputRef}
        testID={testID}
        value={draftText}
        onChangeText={handleChangeText}
        placeholder={formatMoney(0, currency, locale)}
        placeholderTextColor={color.textSecondary}
        keyboardType="decimal-pad"
        inputMode="decimal"
        editable={editable}
        onFocus={() => { keyboardField.onFocus(); handleFocus(); }}
        onBlur={() => setIsFocused(false)}
        accessibilityLabel={`${label}, ${currency}`}
        accessibilityHint={errorText ?? helperText}
        accessibilityState={{ disabled: !!disabled }}
        selectionColor={color.brand}
        selectTextOnFocus={amountMinor === 0}
        caretHidden={showCenteredCaret}
        style={styles.amount}
      />
      {showCenteredCaret ? (
        <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.caretOverlay]}>
          <View style={styles.caret} />
        </View>
      ) : null}
    </View>
    {errorText || helperText ? <Typography.Caption accessibilityLiveRegion={errorText ? "polite" : "none"} styles={{ color: errorText ? "#FDA4AF" : color.textSecondary, textAlign: "center" }}>{errorText ?? helperText}</Typography.Caption> : null}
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
  hero: { alignItems: "stretch", gap: 8, paddingVertical: 20 },
  heroLabel: { alignItems: "center", gap: 2 },
  currency: { color: color.textSecondary, fontSize: 11, letterSpacing: 1.6, textAlign: "center" },
  label: { color: color.textSecondary, textAlign: "center" },
  amount: { minHeight: 72, color: color.textPrimary, fontFamily: "Sora_SemiBold", fontSize: 38, lineHeight: 52, letterSpacing: -1.2, textAlign: "center", fontVariant: ["tabular-nums"], paddingVertical: 8, paddingHorizontal: 0 },
  caretOverlay: { alignItems: "center", justifyContent: "center" },
  caret: { width: 2, height: 40, backgroundColor: color.brand },
});
