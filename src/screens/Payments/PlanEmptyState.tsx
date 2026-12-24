import React from "react";
import { StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";

const { colors } = darkTheme;

/** A Plan section with nothing yet: what it is for and how to start. It replaces `PlanAddButton`. */
export function PlanEmptyState({ icon, title, description, actionLabel, onAction }: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.container}>
      <MaterialIcons name={icon} size={46} color={colors.brandPrimary} importantForAccessibility="no" />
      <Typography.TitleMedium accessibilityRole="header" styles={styles.text}>{title}</Typography.TitleMedium>
      <Typography.BodyLarge styles={[styles.text, styles.description]}>{description}</Typography.BodyLarge>
      <View style={styles.action}><AppButton title={actionLabel} onPress={onAction} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", gap: spacing[8], paddingTop: spacing[48], paddingHorizontal: spacing[20] },
  text: { textAlign: "center" },
  description: { color: colors.textMuted },
  action: { alignSelf: "stretch", marginTop: spacing[8] },
});
