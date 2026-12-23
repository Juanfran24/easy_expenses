import React from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AppButton } from "@/src/components/AppButton";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Typography from "@/src/components/Typography";
import { useOpenAccountDeletion } from "@/src/features/account-deletion/entry";
import GoogleIcon from "../../../assets/images/google_icon.svg";
import { darkTheme, immersiveChrome, immersiveGradient } from "@/src/shared/theme/semantic";

export const authColors = darkTheme.colors;

export function AuthShell({ title, description, onBack, children }: { title: string; description: string; onBack: () => void; children: React.ReactNode }) {
  return <ScreenScaffold scroll showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}>
    <View style={styles.top}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Volver" style={({ pressed }) => [styles.back, pressed && styles.pressed]}><Feather name="arrow-left" size={22} color={authColors.textPrimary} /></Pressable>
      <View style={styles.brand}><Image source={require("../../../assets/images/splash-mark.png")} style={styles.mark} /><Typography.LabelMedium styles={styles.brandText}>easy expenses</Typography.LabelMedium></View>
    </View>
    <View style={styles.intro}><Typography.TitleLarge accessibilityRole="header">{title}</Typography.TitleLarge><Typography.BodyMedium styles={styles.description}>{description}</Typography.BodyMedium></View>
    <View style={styles.surface}><View style={styles.form}>{children}</View></View>
  </ScreenScaffold>;
}

export function AuthMessage({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <View accessibilityLiveRegion="polite" style={[styles.message, { borderLeftColor: error ? authColors.danger : authColors.brandPrimary }]}><Typography.BodyMedium styles={{ color: error ? authColors.expense : authColors.textSecondary }}>{children}</Typography.BodyMedium></View>;
}

export function GoogleButton({ onPress, loading, disabled }: { onPress: () => void; loading: boolean; disabled: boolean }) {
  return <View style={styles.googleGroup}>
    <View style={styles.separator}><View style={styles.rule} /><Typography.Caption styles={{ color: authColors.textMuted }}>o continúa con</Typography.Caption><View style={styles.rule} /></View>
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel="Continuar con Google" accessibilityState={{ busy: loading, disabled }} style={({ pressed }) => [styles.google, (pressed || disabled) && styles.pressed]}>
      {loading ? <ActivityIndicator size="small" color={authColors.textPrimary} /> : <GoogleIcon width={22} height={22} />}
      <Typography.LabelLarge>Google</Typography.LabelLarge>
    </Pressable>
  </View>;
}

export function AuthLink({ prompt, label, onPress, disabled = false }: { prompt?: string; label: string; onPress: () => void; disabled?: boolean }) {
  return <View style={styles.linkRow}>
    {prompt ? <Typography.BodyMedium styles={{ color: authColors.textMuted }}>{prompt}</Typography.BodyMedium> : null}
    <AppButton title={label} variant="text" onPress={onPress} disabled={disabled} />
  </View>;
}

/** Discreet entry for people who already deleted their account; it needs no session. */
export function DeletionStatusLink() {
  const openAccountDeletion = useOpenAccountDeletion();
  return <Pressable onPress={() => openAccountDeletion("status")} accessibilityRole="button" accessibilityHint="Con tu comprobante, sin iniciar sesión." style={({ pressed }) => [styles.deletion, pressed && styles.pressed]}>
    <Typography.Caption styles={styles.deletionText}>¿Eliminaste tu cuenta? <Typography.Caption styles={styles.deletionAction}>Consulta el estado</Typography.Caption></Typography.Caption>
  </Pressable>;
}

export const authStyles = StyleSheet.create({ fields: { gap: 20 }, actions: { gap: 12 }, confirmation: { gap: 16 }, confirmationIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: authColors.brandSubtle, alignItems: "center", justifyContent: "center" }, email: { color: authColors.brandText, fontFamily: "Figtree_SemiBold" }, secondary: { color: authColors.textSecondary } });
const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, flexGrow: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: immersiveChrome.surface, alignItems: "center", justifyContent: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  mark: { width: 32, height: 32 },
  brandText: { color: authColors.textSecondary },
  intro: { gap: 12, paddingTop: 32, paddingBottom: 28, maxWidth: 520, width: "100%", alignSelf: "center" },
  description: { color: authColors.textSecondary },
  surface: { backgroundColor: authColors.surfaceBase, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginHorizontal: -20, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 36, flexGrow: 1 },
  form: { gap: 24, width: "100%", maxWidth: 520, alignSelf: "center" },
  message: { borderLeftWidth: 2, paddingLeft: 12, paddingVertical: 4 },
  googleGroup: { gap: 16 },
  separator: { flexDirection: "row", alignItems: "center", gap: 12 },
  rule: { height: StyleSheet.hairlineWidth, flex: 1, backgroundColor: authColors.borderDefault },
  google: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: authColors.borderDefault, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 16 },
  linkRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 6 },
  deletion: { minHeight: 48, justifyContent: "center", alignSelf: "center" },
  deletionText: { color: authColors.textMuted, textAlign: "center" },
  deletionAction: { color: authColors.textPrimary, textDecorationLine: "underline" },
  pressed: { opacity: 0.6 },
});
