import React from "react";
import { ActivityIndicator, GestureResponderEvent, Pressable, StyleSheet, type AccessibilityState } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";

export type AppButtonVariant = "primary" | "secondary" | "text" | "destructive";

interface AppButtonProps {
  title: string;
  onPress?: (event: GestureResponderEvent) => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  // Anexo §6.3 ("Loading cuando realice una mutación") y U-04.2 cierre
  // ("doble tap bloqueado durante mutaciones con progreso visible en el
  // CTA"): bloquea onPress igual que `disabled` y además dibuja un spinner.
  loading?: boolean;
  // Solo tiene efecto en la variante compacta "text".
  textAndIconColor?: string;
  nameIcon?: keyof typeof MaterialIcons.glyphMap;
  /** Variante "text" sin caja y centrada, para la acción menos frecuente de una pantalla. */
  borderless?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: Pick<AccessibilityState, "expanded" | "selected">;
}

// Colores por variante y estado `pressed` (anexo §6.3: default/pressed son
// estados obligatorios). primary/secondary/destructive comparten un mismo
// lenguaje: relleno en reposo, contorno al presionar (secondary aclara su
// gris) — así el texto nunca queda del mismo color que su propio fondo
// en ningún estado. Arregla de raíz, para las tres variantes con relleno (no
// solo la que S-06.5 parcheó), el bug real que tenía la versión anterior:
// animaba el fondo de "contained" hacia transparent mientras el texto se
// quedaba fijo en el mismo tono oscuro, invisible durante todo el press.
function resolveColors(variant: Exclude<AppButtonVariant, "text">, pressed: boolean) {
  switch (variant) {
    case "primary":
      return pressed
        ? { background: "transparent", border: color.brand, text: color.textPrimary }
        : { background: color.brand, border: color.brand, text: color.onBrand };
    case "destructive":
      return pressed
        ? { background: "transparent", border: color.negative, text: color.negative }
        : { background: color.negative, border: color.negative, text: color.onBrand };
    case "secondary":
      return pressed
        ? { background: color.border, border: color.border, text: color.textPrimary }
        : { background: color.surfaceElevated, border: color.borderSubtle, text: color.textPrimary };
  }
}

export const AppButton = ({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  textAndIconColor,
  nameIcon,
  borderless = false,
  accessibilityLabel,
  accessibilityState,
}: AppButtonProps) => {
  const isInert = disabled || loading;

  const handlePress = (event: GestureResponderEvent) => {
    if (isInert) return;
    onPress?.(event);
  };

  if (variant === "text") {
    const textColor = textAndIconColor ?? color.textPrimary;
    return (
      <Pressable
        onPress={handlePress}
        disabled={isInert}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ ...accessibilityState, disabled: isInert, busy: loading }}
        // §5.5: "preferir el estado pressed de Pressable para botones
         // sencillos" — un cambio de opacidad inmediato da feedback al tocar.
        style={({ pressed }) => [
          styles.textVariant,
          borderless && styles.borderless,
          (pressed || isInert) && styles.pressedOpacity,
        ]}
      >
        <FlexBox style={styles.textIconRow}>
          {loading ? <ActivityIndicator size="small" color={textColor} /> : null}
          <Typography.LabelLarge styles={[styles.compactLabel, { color: textColor }]}>{title}</Typography.LabelLarge>
          {!loading && nameIcon ? (
            <MaterialIcons
              name={nameIcon}
              size={20}
              color={textColor}
            />
          ) : null}
        </FlexBox>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={isInert}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ ...accessibilityState, disabled: isInert, busy: loading }}
      style={({ pressed }) => {
        const { background, border } = resolveColors(variant, pressed);
        return [
          styles.filledBase,
          { backgroundColor: background, borderColor: border },
          isInert && styles.pressedOpacity,
        ];
      }}
    >
      {({ pressed }) => {
        const { text } = resolveColors(variant, pressed);
        return (
          <FlexBox style={styles.textIconRow}>
            {loading ? <ActivityIndicator size="small" color={text} /> : nameIcon ? <MaterialIcons name={nameIcon} size={20} color={text} /> : null}
            <Typography.LabelLarge styles={{ color: text, textAlign: "center", flexShrink: 1 }}>{title}</Typography.LabelLarge>
          </FlexBox>
        );
      }}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  filledBase: {
    borderWidth: 1,
    borderRadius: radius.control,
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  textVariant: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: color.borderSubtle,
    backgroundColor: color.surfaceElevated,
    borderRadius: radius.control,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  borderless: { borderWidth: 0, backgroundColor: "transparent", alignSelf: "center" },
  textIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  compactLabel: {
    flexShrink: 1,
  },
  pressedOpacity: {
    opacity: 0.5,
  },
});
