import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import ScreenScaffold from "../ScreenScaffold";
import Typography from "../Typography";
import { darkTheme, immersiveChrome, immersiveGradient } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

type IconName = React.ComponentProps<typeof Feather>["name"];
export function DetailAction({ icon, label, onPress, disabled = false }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={({ pressed }) => [styles.action, (pressed || disabled) && styles.pressed]}>
    <View style={styles.circle}><Feather name={icon} size={22} color={colors.textPrimary} importantForAccessibility="no" /></View>
    <Typography.LabelMedium styles={styles.actionLabel}>{label}</Typography.LabelMedium>
  </Pressable>;
}

export function DetailScene({ title, onBack, onMore, moreLabel = "Más opciones", hero, children }: { title: string; onBack: () => void; onMore?: () => void; moreLabel?: string; hero: React.ReactNode; children: React.ReactNode }) {
  return <ScreenScaffold scroll showsVerticalScrollIndicator={false} contentContainerStyle={styles.screen} background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}>
    <View style={styles.header}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Volver" style={({ pressed }) => [styles.back, pressed && styles.pressed]}><Feather name="arrow-left" size={22} color={colors.textPrimary} /></Pressable>
      <Typography.LabelLarge styles={styles.headerTitle}>{title}</Typography.LabelLarge>
      {onMore ? <Pressable onPress={onMore} accessibilityRole="button" accessibilityLabel={moreLabel} style={({ pressed }) => [styles.back, pressed && styles.pressed]}><Feather name="more-horizontal" size={22} color={colors.textPrimary} /></Pressable> : <View style={styles.placeholder} />}
    </View>
    <View style={styles.hero}>{hero}</View>
    <View style={styles.surface}>{children}</View>
  </ScreenScaffold>;
}

export const detailStyles = StyleSheet.create({
  eyebrow: { color: colors.textSecondary, textAlign: "center" },
  name: { color: colors.textPrimary, textAlign: "center", fontSize: 24, lineHeight: 34 },
  amount: { color: colors.textPrimary, textAlign: "center", fontSize: 38, lineHeight: 52, letterSpacing: -1.2, fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 28, marginTop: 12 },
  heroIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: immersiveChrome.surface },
  heading: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  section: { gap: 12 },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 8, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: darkTheme.colors.borderSubtle },
  label: { color: darkTheme.colors.textMuted },
  value: { color: darkTheme.colors.textPrimary, flexShrink: 1 },
  sheet: { paddingHorizontal: 20, paddingBottom: 12 },
  sheetAction: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
});
const styles = StyleSheet.create({
  screen: { paddingHorizontal: 16, paddingTop: 8, flexGrow: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: immersiveChrome.surface, alignItems: "center", justifyContent: "center" },
  placeholder: { width: 48 },
  headerTitle: { flex: 1, textAlign: "center", color: colors.textPrimary },
  hero: { alignItems: "center", gap: 10, paddingTop: 24, paddingBottom: 32 },
  surface: { backgroundColor: colors.surfaceBase, borderTopLeftRadius: 32, borderTopRightRadius: 32, marginHorizontal: -16, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40, gap: 24, flexGrow: 1 },
  action: { alignItems: "center", gap: 8, minWidth: 76, maxWidth: 120 },
  circle: { width: 52, height: 52, borderRadius: 26, backgroundColor: immersiveChrome.surface, borderWidth: 1, borderColor: immersiveChrome.border, alignItems: "center", justifyContent: "center" },
  actionLabel: { color: colors.textPrimary, textAlign: "center", fontSize: 12 },
  pressed: { opacity: 0.6 },
});
