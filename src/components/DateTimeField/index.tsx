import React, { useCallback, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerChangeEvent } from "@react-native-community/datetimepicker";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { resolveFieldTone } from "@/src/shared/theme/fieldTone";

export type DateTimeFieldVariant = "date" | "datetime";

export interface DateTimeFieldProps {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  variant?: DateTimeFieldVariant;
  // Locale explícito en vez del `es-ES` fijo que tenía AppDateField (anexo
  // §6.4). El modelo `Space` todavía no declara un locale propio (solo
  // `baseCurrency`/`timezone`, src/models/Space.ts) — ver pendiente en el
  // cierre de sesión.
  locale?: string;
  // IANA (p. ej. "America/Bogota"). Se muestra junto al valor solo cuando
  // variant="datetime": una fecha sin hora no tiene un instante al que un
  // huso horario le cambie el valor mostrado.
  timezone?: string;
  /** Date-only picker follows the space rather than the device when supplied. */
  dateTimezone?: string;
  placeholder?: string;
  helperText?: string;
  errorText?: string;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  testID?: string;
}

const DEFAULT_LOCALE = "es-CO";

type PickerStep = "date" | "time" | null;

const combineDateAndTime = (datePart: Date, timePart: Date): Date =>
  new Date(
    datePart.getFullYear(),
    datePart.getMonth(),
    datePart.getDate(),
    timePart.getHours(),
    timePart.getMinutes()
  );

// Anexo §6.1/§6.4: fecha, hora, timezone visible cuando sea relevante,
// validación, y locale real en vez de "es-ES" fijo. `mode="datetime"` de
// @react-native-community/datetimepicker solo existe en iOS (ver su
// README) — en vez de bifurcar por `Platform.OS` (no verificable en este
// entorno de desarrollo, sin simulador iOS), `variant="datetime"` usa
// siempre el mismo flujo de dos pasos (fecha → hora) en ambas plataformas:
// un solo camino que implementar, probar y validar.
export const DateTimeField = ({
  label,
  value,
  onChange,
  variant = "date",
  locale = DEFAULT_LOCALE,
  timezone,
  dateTimezone,
  placeholder,
  helperText,
  errorText,
  error,
  disabled = false,
  readOnly = false,
  loading = false,
  testID,
}: DateTimeFieldProps) => {
  const [pickerStep, setPickerStep] = useState<PickerStep>(null);
  const [pendingDate, setPendingDate] = useState<Date | null>(null);
  const isInert = disabled || readOnly || loading;
  const hasError = error || Boolean(errorText);
  const tone = resolveFieldTone({ error: hasError, focused: pickerStep !== null, disabled });
  const helperMessage = hasError ? errorText : helperText;
  const resolvedPlaceholder =
    placeholder ?? (variant === "datetime" ? "Seleccionar fecha y hora" : "Seleccionar fecha");

  const open = () => {
    if (isInert) return;
    setPickerStep("date");
  };

  const dismiss = useCallback(() => {
    setPickerStep(null);
    setPendingDate(null);
  }, []);

  const handleNativeValueChange = useCallback((_event: DateTimePickerChangeEvent, selected: Date) => {
    if (variant === "datetime" && pickerStep === "date") {
      setPendingDate(selected);
      setPickerStep("time");
      return;
    }
    onChange(variant === "datetime" && pickerStep === "time"
      ? combineDateAndTime(pendingDate ?? selected, selected)
      : selected);
    dismiss();
  }, [dismiss, onChange, pendingDate, pickerStep, variant]);

  const formatDisplay = (date: Date): string => {
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      ...(variant === "datetime" ? { hour: "2-digit", minute: "2-digit" } : {}),
      ...(dateTimezone || timezone ? { timeZone: dateTimezone ?? timezone } : {}),
    };
    return new Intl.DateTimeFormat(locale, options).format(date);
  };

  const timezoneLabel =
    variant === "datetime" && timezone && value
      ? new Intl.DateTimeFormat(locale, { timeZone: timezone, timeZoneName: "short" })
          .formatToParts(value)
          .find((part) => part.type === "timeZoneName")?.value
      : undefined;

  const displayText = value
    ? timezoneLabel
      ? `${formatDisplay(value)} (${timezoneLabel})`
      : formatDisplay(value)
    : resolvedPlaceholder;

  return (
    <View>
      <Typography.LabelMedium styles={{ color: tone.label, marginBottom: spacing[8] }}>
        {label}
      </Typography.LabelMedium>
      <Pressable
        testID={testID}
        onPress={open}
        disabled={isInert}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={helperMessage}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          styles.box,
          { borderColor: tone.border },
          disabled && styles.disabledBox,
          pressed && !isInert && styles.pressedOpacity,
        ]}
      >
        <Typography.BodyLarge
          numberOfLines={1}
          styles={{ flex: 1, color: value ? tone.text : color.textMuted }}
        >
          {displayText}
        </Typography.BodyLarge>
        {loading ? (
          <ActivityIndicator size="small" color={tone.icon} />
        ) : (
          <MaterialIcons
            name={variant === "datetime" ? "event" : "calendar-today"}
            size={20}
            color={tone.icon}
            importantForAccessibility="no"
          />
        )}
      </Pressable>
      {helperMessage ? (
        <Typography.Caption
          accessibilityLiveRegion={hasError ? "polite" : "none"}
          styles={{ color: tone.helper, marginTop: spacing[4] }}
        >
          {helperMessage}
        </Typography.Caption>
      ) : null}

      {pickerStep ? (
        <DateTimePicker
          testID={testID ? `${testID}-native-picker` : undefined}
          value={(pickerStep === "time" ? pendingDate : value) ?? new Date()}
          mode={pickerStep}
          timeZoneName={dateTimezone}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onValueChange={handleNativeValueChange}
          onDismiss={dismiss}
        />
      ) : null}
    </View>
  );
};

export default DateTimeField;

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
  pressedOpacity: {
    opacity: 0.7,
  },
});
