import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Typography from "@/src/components/Typography";
import { AppButton } from "@/src/components/AppButton";
import { useAuthNavigation } from "@/src/navigation/auth/useAuthNavigation";
import { useOpenAccountDeletion } from "@/src/features/account-deletion/entry";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

export default function Landing() {
  const navigation = useAuthNavigation();
  const openAccountDeletion = useOpenAccountDeletion();
  return <ScreenScaffold scroll showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} background={<LinearGradient colors={immersiveGradient} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />}>
    <View style={styles.brand}><Image source={require("../../../../assets/images/splash-mark.png")} style={styles.smallMark} /><Typography.LabelMedium styles={styles.secondary}>easy expenses</Typography.LabelMedium></View>
    <View style={styles.hero}>
      <Image source={require("../../../../assets/images/splash-mark.png")} style={styles.mark} accessible={false} />
      <Typography.Display accessibilityRole="header" styles={styles.headline}>Tu dinero.</Typography.Display>
      <Typography.Display styles={[styles.headline, styles.accent]}>Tus decisiones.</Typography.Display>
      <Typography.BodyLarge styles={styles.description}>Ten claro dónde está tu dinero, en qué se va y hacia dónde quieres llevarlo.</Typography.BodyLarge>
    </View>
    <View style={styles.actions}>
      <AppButton title="Crear cuenta" onPress={() => navigation.navigate("Register")} />
      <AppButton title="Iniciar sesión" variant="secondary" onPress={() => navigation.navigate("Login")} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Consultar estado de eliminación"
        accessibilityHint="Con tu comprobante, sin iniciar sesión."
        onPress={() => openAccountDeletion("status")}
        style={({ pressed }) => [styles.deletionEntry, pressed && styles.deletionEntryPressed]}
      >
        <View style={styles.receiptIcon} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <MaterialCommunityIcons name="receipt-text-outline" size={20} color={colors.brandPrimary} />
        </View>
        <View style={styles.deletionCopy}>
          <Typography.LabelMedium>Consultar estado de eliminación</Typography.LabelMedium>
          <Typography.BodyMedium>Con tu comprobante, sin iniciar sesión.</Typography.BodyMedium>
        </View>
        <Feather name="chevron-right" size={16} color={colors.brandPrimary} accessible={false} importantForAccessibility="no" />
      </Pressable>
      <Typography.Caption styles={styles.footnote}>Ingresos, gastos y metas. En un mismo lugar.</Typography.Caption>
    </View>
  </ScreenScaffold>;
}
const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 28, gap: 24 },
  brand: { flexDirection: "row", alignItems: "center", gap: 6 },
  smallMark: { width: 32, height: 32 },
  secondary: { color: colors.textSecondary },
  hero: { flexGrow: 1, justifyContent: "center", paddingVertical: 24, maxWidth: 520, width: "100%", alignSelf: "center" },
  mark: { width: 120, height: 120, marginLeft: -16, marginBottom: 24 },
  headline: { fontSize: 38, lineHeight: 50, letterSpacing: -1.5, color: colors.textPrimary },
  accent: { color: colors.brandPrimary },
  description: { color: colors.textSecondary, marginTop: 20, lineHeight: 27 },
  actions: { gap: 12, width: "100%", maxWidth: 520, alignSelf: "center" },
  deletionEntry: { flexDirection: "row", alignItems: "center", minHeight: 64, gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.borderDefault, backgroundColor: colors.surfaceCard },
  deletionEntryPressed: { backgroundColor: colors.surfaceElevated },
  receiptIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.surfaceElevated, alignItems: "center", justifyContent: "center" },
  deletionCopy: { flex: 1, gap: 4 },
  footnote: { color: colors.textSecondary, textAlign: "center", marginTop: 8 },
});
