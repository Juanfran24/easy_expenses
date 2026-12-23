import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Typography from "@/src/components/Typography";
import { AppButton } from "@/src/components/AppButton";
import { useAuthNavigation } from "@/src/navigation/auth/useAuthNavigation";
import { DeletionStatusLink } from "../AuthShell";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

export default function Landing() {
  const navigation = useAuthNavigation();
  return <ScreenScaffold scroll showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} background={<LinearGradient colors={immersiveGradient} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />}>
    <View style={styles.hero}>
      <Image source={require("../../../../assets/images/splash-mark.png")} style={styles.mark} accessible={false} />
      <Typography.Figure accessibilityRole="header" styles={styles.headline}>Tu dinero.</Typography.Figure>
      <Typography.Figure styles={[styles.headline, styles.accent]}>Tus decisiones.</Typography.Figure>
      <Typography.BodyLarge styles={styles.description}>Ten claro dónde está tu dinero, en qué se va y hacia dónde quieres llevarlo.</Typography.BodyLarge>
    </View>
    <View style={styles.actions}>
      <AppButton title="Crear cuenta" onPress={() => navigation.navigate("Register")} />
      <AppButton title="Iniciar sesión" variant="secondary" onPress={() => navigation.navigate("Login")} />
      <DeletionStatusLink />
    </View>
  </ScreenScaffold>;
}
const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12, gap: 24 },
  hero: { flexGrow: 1, justifyContent: "center", paddingVertical: 24, maxWidth: 520, width: "100%", alignSelf: "center" },
  mark: { width: 120, height: 120, marginLeft: -18, marginBottom: 24 },
  headline: { color: colors.textPrimary },
  accent: { color: colors.brandPrimary },
  description: { color: colors.textSecondary, marginTop: 20, lineHeight: 27 },
  actions: { gap: 12, width: "100%", maxWidth: 520, alignSelf: "center" },
});
