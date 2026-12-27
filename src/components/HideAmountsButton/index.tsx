import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { setAmountsHidden, useAmountsHidden } from "@/src/features/hidden-amounts/store";
import { darkTheme } from "@/src/shared/theme/semantic";

/** Hides or shows every amount in the app. */
export function HideAmountsButton() {
  const hidden = useAmountsHidden();
  return (
    <Pressable
      onPress={() => setAmountsHidden(!hidden)}
      accessibilityRole="button"
      accessibilityLabel={hidden ? "Mostrar montos" : "Ocultar montos"}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Feather name={hidden ? "eye-off" : "eye"} size={21} color={darkTheme.colors.textPrimary} importantForAccessibility="no" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 48, minHeight: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: darkTheme.colors.borderSubtle, backgroundColor: darkTheme.colors.surfaceElevated },
  pressed: { opacity: 0.65 },
});
