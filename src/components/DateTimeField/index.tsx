import React, { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { resolveFieldTone } from "@/src/shared/theme/fieldTone";
import { formatDay, formatTime } from "@/src/utils/dateFormat";

export type DateTimeFieldVariant = "date" | "time";

export interface DateTimeFieldProps {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  variant?: DateTimeFieldVariant;
  /** IANA zone the field shows and edits. Without it, the device's. */
  timezone?: string;
  placeholder?: string;
  helperText?: string;
  errorText?: string;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  testID?: string;
}

// For a date with its time use `DateAndTimeFields`.
export const DateTimeField = ({
  label,
  value,
  onChange,
  variant = "date",
  timezone,
  placeholder,
  helperText,
  errorText,
  error,
  disabled = false,
  readOnly = false,
  loading = false,
  testID,
}: DateTimeFieldProps) => {
  const [open, setOpen] = useState(false);
  const isInert = disabled || readOnly || loading;
  const hasError = error || Boolean(errorText);
  const tone = resolveFieldTone({ error: hasError, focused: open, disabled });
  const helperMessage = hasError ? errorText : helperText;
  const displayText = value
    ? (variant === "time" ? formatTime : formatDay)(value, timezone)
    : placeholder ?? (variant === "time" ? "Seleccionar hora" : "Seleccionar fecha");

  return (
    <View>
      <Typography.LabelMedium styles={{ color: tone.label, marginBottom: spacing[8] }}>
        {label}
      </Typography.LabelMedium>
      <Pressable
        testID={testID}
        onPress={() => { if (!isInert) setOpen(true); }}
        disabled={isInert}
        accessibilityRole="button"
        accessibilityLabel={value ? `${label}: ${displayText}` : label}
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
            name={variant === "time" ? "schedule" : "calendar-today"}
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

      {open ? (
        <DateTimePicker
          testID={testID ? `${testID}-native-picker` : undefined}
          value={value ?? new Date()}
          mode={variant}
          timeZoneName={timezone}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onValueChange={(_event, selected) => { setOpen(false); onChange(selected); }}
          onDismiss={() => setOpen(false)}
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
