import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { combineDateAndTimeInZone } from "../../../functions/recurrenceCalendar";
import { spacing } from "@/src/shared/theme/spacing";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";
import { DateTimeField } from "./index";

// Date and time side by side, each with its own picker. Both read and write the
// clock of `timezone`, so changing one never moves the other.
export function DateAndTimeFields({ value, onChange, timezone, helperText, disabled }: {
  value: Date;
  onChange: (value: Date) => void;
  timezone: string;
  helperText?: string;
  disabled?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 330;
  return (
    <View style={styles.group}>
      <View style={[styles.row, stacked && styles.stacked]}>
        <View style={!stacked && styles.date}>
          <DateTimeField label="Fecha" value={value} timezone={timezone} disabled={disabled}
            onChange={(date) => onChange(combineDateAndTimeInZone(date, value, timezone))} />
        </View>
        <View style={!stacked && styles.time}>
          <DateTimeField label="Hora" variant="time" value={value} timezone={timezone} disabled={disabled}
            onChange={(time) => onChange(combineDateAndTimeInZone(value, time, timezone))} />
        </View>
      </View>
      {helperText ? <Typography.Caption styles={styles.helper}>{helperText}</Typography.Caption> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing[4] },
  row: { flexDirection: "row", gap: spacing[12] },
  stacked: { flexDirection: "column" },
  date: { flex: 1.1 },
  time: { flex: 1 },
  helper: { color: color.textMuted },
});
