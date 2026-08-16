import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";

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
}

export const FilterChip = ({ label, selected, count, onPress, onClear, testID }: FilterChipProps) => {
  const displayLabel = typeof count === "number" ? `${label} (${count})` : label;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={displayLabel}
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressedOpacity]}
    >
      <Typography.LabelMedium styles={{ color: selected ? color.onBrand : color.textPrimary }}>
        {displayLabel}
      </Typography.LabelMedium>
      {selected && onClear ? (
        <Pressable
          onPress={onClear}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`Quitar filtro ${label}`}
        >
          <MaterialIcons name="close" size={16} color={color.onBrand} />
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
    borderColor: color.border,
  },
  chipSelected: {
    backgroundColor: color.brand,
    borderColor: color.brand,
  },
  pressedOpacity: {
    opacity: 0.7,
  },
});
