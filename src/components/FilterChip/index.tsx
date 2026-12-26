import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { darkTheme } from "@/src/shared/theme/semantic";

interface FilterChipProps {
  label: string;
  selected: boolean;
  count?: number;
  onPress: () => void;
  // Anexo §6.1: "Estado seleccionado, contador y acción de limpiar". Sin
  // `onClear`, el chip solo alterna (mismo `onPress` limpia el filtro) — el
  // botón "x" es un atajo adicional, no el único camino para deseleccionar.
  onClear?: () => void;
  testID?: string;
  appearance?: "default" | "subtle";
}

export const FilterChip = ({ label, selected, count, onPress, onClear, testID, appearance = "default" }: FilterChipProps) => {
  const displayLabel = typeof count === "number" ? `${label} (${count})` : label;
  const subtle = appearance === "subtle";
  const textColor = subtle ? selected ? darkTheme.colors.brandPrimary : darkTheme.colors.textSecondary : selected ? color.onBrand : color.textPrimary;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={displayLabel}
      accessibilityState={{ selected }}
      hitSlop={subtle ? undefined : { top: 6, bottom: 6 }}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, subtle && { minHeight: 48, borderRadius: 12, paddingHorizontal: 12, borderColor: selected ? darkTheme.colors.brandPrimary : darkTheme.colors.borderSubtle, backgroundColor: selected ? darkTheme.colors.surfaceElevated : darkTheme.colors.surfaceCard }, pressed && styles.pressedOpacity]}
    >
      <Typography.LabelMedium styles={{ color: textColor, ...(subtle ? { flexShrink: 1 } : {}) }}>
        {displayLabel}
      </Typography.LabelMedium>
      {selected && onClear ? (
        <Pressable
          onPress={onClear}
          // 48 dp around the icon without leaving the chip, so it grows more towards the label.
          hitSlop={{ top: 16, bottom: 16, left: 20, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={`Quitar filtro ${label}`}
        >
          <MaterialIcons name="close" size={16} color={textColor} />
        </Pressable>
      ) : null}
    </Pressable>
  );
};

export default FilterChip;

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing[4],
    minHeight: 36,
    paddingHorizontal: spacing[16],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: color.borderSubtle,
    backgroundColor: color.surfaceElevated,
  },
  chipSelected: {
    backgroundColor: color.brand,
    borderColor: color.brand,
  },
  pressedOpacity: {
    opacity: 0.7,
  },
});
