import React, { useState } from "react";
import { useKeyboardField } from "@/src/components/KeyboardForm";
import {
  ActivityIndicator,
  KeyboardTypeOptions,
  Pressable,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { typography } from "@/src/shared/theme/typography";
import { resolveFieldTone } from "@/src/shared/theme/fieldTone";

export type TextFieldType = "text" | "email" | "password" | "number" | "decimal";

export interface TextFieldProps {
  label: string;
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  type?: TextFieldType;
  helperText?: string;
  errorText?: string;
  error?: boolean;
  disabled?: boolean;
  // Anexo §6.3 "read-only para rol viewer": no editable, pero a diferencia
  // de disabled conserva el tono normal — un dato real no debe leerse como
  // atenuado/inactivo solo porque el rol no puede editarlo.
  readOnly?: boolean;
  loading?: boolean;
  prefix?: string;
  suffix?: string;
  maxLength?: number;
  multiline?: boolean;
  numberOfLines?: number;
  onFocus?: () => void;
  onBlur?: () => void;
  autoCapitalize?: TextInputProps["autoCapitalize"];
  autoComplete?: TextInputProps["autoComplete"];
  autoCorrect?: TextInputProps["autoCorrect"];
  testID?: string;
  appearance?: "default" | "prominent";
}

const KEYBOARD_BY_TYPE: Record<TextFieldType, KeyboardTypeOptions> = {
  text: "default",
  email: "email-address",
  password: "default",
  number: "numeric",
  decimal: "decimal-pad",
};

const INPUT_MODE_BY_TYPE: Record<TextFieldType, TextInputProps["inputMode"]> = {
  text: "text",
  email: "email",
  password: "text",
  number: "numeric",
  decimal: "decimal",
};

// Anexo §6.1/§6.4: label, ayuda, error, disabled, prefijos/sufijos y
// teclado correcto — reemplaza el color de texto igual al muted y el ícono
// de contraseña sin `accessibilityLabel` que arrastraba `AppTextInput`.
export const TextField = ({
  label,
  value,
  onChangeText,
  placeholder,
  type = "text",
  helperText,
  errorText,
  error = false,
  disabled = false,
  readOnly = false,
  loading = false,
  prefix,
  suffix,
  maxLength,
  multiline = false,
  numberOfLines,
  onFocus,
  onBlur,
  autoCapitalize,
  autoComplete,
  autoCorrect,
  testID,
  appearance = "default",
}: TextFieldProps) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const keyboardField = useKeyboardField();
  const isInert = disabled || readOnly || loading;
  const hasError = error || Boolean(errorText);
  const tone = resolveFieldTone({ error: hasError, focused: isFocused, disabled });
  const prominent = appearance === "prominent";

  const handleFocus = () => {
    setIsFocused(true);
    keyboardField.onFocus();
    onFocus?.();
  };
  const handleBlur = () => {
    setIsFocused(false);
    onBlur?.();
  };

  const helperMessage = hasError ? errorText : helperText;

  return (
    <View ref={keyboardField.fieldRef} collapsable={false}>
      <Typography.LabelMedium styles={[{ color: tone.label, marginBottom: spacing[8] }, prominent && styles.prominentLabel]}>
        {label}
      </Typography.LabelMedium>
      <View
        style={[
          styles.box,
          { borderColor: tone.border },
          prominent && [styles.prominentBox, !isFocused && !hasError && styles.prominentIdle],
          disabled && styles.disabledBox,
        ]}
      >
        {prefix ? (
          <Typography.BodyLarge styles={{ color: tone.icon, marginRight: spacing[8] }}>
            {prefix}
          </Typography.BodyLarge>
        ) : null}
        <TextInput
          ref={keyboardField.inputRef}
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          placeholderTextColor={color.textMuted}
          editable={!isInert}
          keyboardType={KEYBOARD_BY_TYPE[type]}
          inputMode={INPUT_MODE_BY_TYPE[type]}
          secureTextEntry={type === "password" && !showPassword}
          maxLength={maxLength}
          multiline={multiline}
          numberOfLines={numberOfLines}
          autoCapitalize={autoCapitalize ?? (type === "email" ? "none" : "sentences")}
          autoComplete={autoComplete}
          autoCorrect={autoCorrect}
          accessibilityLabel={label}
          accessibilityHint={helperMessage}
          accessibilityState={{ disabled }}
          selectionColor={color.brand}
          style={[typography.bodyLarge, styles.input, { color: tone.text }, prominent && styles.prominentInput, multiline && { minHeight: 100, textAlignVertical: "top" }]}
        />
        {loading ? <ActivityIndicator size="small" color={tone.icon} /> : null}
        {!loading && type === "password" ? (
          <Pressable
            onPress={() => setShowPassword((current) => !current)}
            disabled={disabled}
            // Anexo §5.4: área táctil mínima 48×48 dp aunque el glifo (20)
            // sea menor — el hitSlop nunca reduce el tamaño visual.
            hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            style={({ pressed }) => pressed && styles.pressedOpacity}
          >
            <MaterialIcons
              name={showPassword ? "visibility-off" : "visibility"}
              size={20}
              color={tone.icon}
            />
          </Pressable>
        ) : null}
        {!loading && type !== "password" && suffix ? (
          <Typography.BodyLarge styles={[{ color: tone.icon, marginLeft: spacing[8] }, prominent && styles.prominentSuffix]}>
            {suffix}
          </Typography.BodyLarge>
        ) : null}
      </View>
      {helperMessage ? (
        <Typography.Caption
          accessibilityLiveRegion={hasError ? "polite" : "none"}
          styles={{ color: tone.helper, marginTop: spacing[4] }}
        >
          {helperMessage}
        </Typography.Caption>
      ) : null}
    </View>
  );
};

export default TextField;

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.control,
    minHeight: 48,
    paddingHorizontal: spacing[16],
  },
  disabledBox: {
    opacity: 0.5,
  },
  input: {
    flex: 1,
    paddingVertical: spacing[12],
  },
  prominentLabel: { color: color.textPrimary, textAlign: "center" },
  prominentBox: { minHeight: 56, backgroundColor: color.canvas, paddingHorizontal: spacing[12] },
  prominentIdle: { borderColor: color.border },
  prominentInput: { ...typography.titleLarge, fontVariant: ["tabular-nums"], paddingVertical: spacing[8] },
  prominentSuffix: { ...typography.caption, color: color.textSecondary },
  pressedOpacity: {
    opacity: 0.5,
  },
});
