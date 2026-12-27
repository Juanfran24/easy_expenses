import React from "react";
import { GestureResponderEvent, Pressable, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { color } from "@/src/shared/theme/colors";

interface IconButtonProps {
  name: keyof typeof MaterialIcons.glyphMap;
  onPress?: (event: GestureResponderEvent) => void;
  // Anexo §5.4: 20 para acciones compactas, 24 para navegación y controles.
  size?: 20 | 24;
  color?: string;
  disabled?: boolean;
  // Anexo §5.4: "Todo icon-only requiere accessibilityLabel y
  // accessibilityHint cuando el efecto no sea obvio" — sin valor por
  // defecto posible (a diferencia de AppButton, que puede caer al título
  // visible): un ícono solo no tiene texto del que derivar uno.
  accessibilityLabel: string;
  accessibilityHint?: string;
}

export const IconButton = ({
  name,
  onPress,
  size = 24,
  color: glyphColor = color.textPrimary,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
}: IconButtonProps) => {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      // Anexo §5.4: área táctil mínima 48×48 dp aunque el glifo sea de 20 o
      // 24 — el hit-slop nunca reduce el tamaño visual del ícono, solo
      // amplía la zona tocable alrededor de él.
      style={({ pressed }) => [
        styles.hitArea,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <MaterialIcons name={name} size={size} color={disabled ? color.textMuted : glyphColor} />
    </Pressable>
  );
};

export default IconButton;

const styles = StyleSheet.create({
  hitArea: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.5,
  },
});
