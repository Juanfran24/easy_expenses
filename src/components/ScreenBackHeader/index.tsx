import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { darkTheme } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import Typography from "../Typography";

export function ScreenBackHeader({ title, onBack, backLabel = "Volver", compact }: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  compact?: boolean;
}) {
  const Title = compact ? Typography.TitleLarge : Typography.TitleMedium;
  return (
    <View style={[styles.header, compact && styles.compact]}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Feather name="arrow-left" size={22} color={darkTheme.colors.textPrimary} importantForAccessibility="no" />
      </Pressable>
      <Title accessibilityRole="header" styles={styles.title}>{title}</Title>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing[16], paddingTop: spacing[16], paddingBottom: spacing[8] },
  compact: { paddingTop: 0 },
  back: {
    width: spacing[48], height: spacing[48], borderRadius: spacing[24],
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: darkTheme.colors.borderSubtle, backgroundColor: darkTheme.colors.surfaceElevated,
  },
  title: { flexShrink: 1 },
  pressed: { opacity: 0.65 },
});
