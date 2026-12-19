import React from "react";
import { StyleSheet, View } from "react-native";
import Typography from "../Typography";
import { darkTheme } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

export function PlanSectionIntro({ description }: { description: string }) {
  return (
    <View style={styles.container}>
      <Typography.BodyMedium styles={styles.description}>{description}</Typography.BodyMedium>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 16, marginBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderDefault },
  description: { color: colors.textSecondary },
});
