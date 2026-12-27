import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

/** Underlined text whose icon says that it leaves the app for the browser. */
export function ExternalLink({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} accessibilityHint="Se abre en el navegador" accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.link, (pressed || disabled) && styles.dimmed]}>
      <Typography.LabelMedium styles={styles.text}>{label}</Typography.LabelMedium>
      <MaterialIcons name="open-in-new" size={16} color={colors.textPrimary} importantForAccessibility="no" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 48, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6 },
  text: { color: colors.textPrimary, textDecorationLine: "underline", flexShrink: 1 },
  dimmed: { opacity: 0.6 },
});
