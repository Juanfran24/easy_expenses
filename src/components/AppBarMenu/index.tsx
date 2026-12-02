import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { BottomSheet } from "../BottomSheet";
import Typography from "../Typography";
import { Navigation } from "@/src/utils";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { darkTheme } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

export default function AppBarMenu() {
  const [visible, setVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigation = Navigation();
  const { user, handleLogout } = useAuth();
  const logout = async () => {
    setLoggingOut(true);
    try { await handleLogout(); }
    catch { Alert.alert("No se pudo cerrar sesión", "Inténtalo de nuevo. Tu sesión sigue abierta."); }
    finally { setLoggingOut(false); }
  };
  const confirmLogout = () => {
    setVisible(false);
    Alert.alert("Cerrar sesión", "Tus datos guardados no se eliminarán. ¿Quieres salir de tu cuenta?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Cerrar sesión", onPress: () => void logout() },
    ]);
  };

  return <>
    <Pressable onPress={() => setVisible(true)} disabled={loggingOut} accessibilityRole="button" accessibilityLabel="Opciones de la aplicación" accessibilityState={{ expanded: visible, disabled: loggingOut, busy: loggingOut }} style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}>
      <Feather name="menu" size={23} color={colors.textPrimary} />
    </Pressable>
    <BottomSheet visible={visible} onClose={() => setVisible(false)} title="Tu cuenta">
      <View style={styles.identity}>
        <View style={styles.avatar}><Typography.TitleSmall styles={{ color: colors.brandText }}>{(user?.displayName?.trim() || user?.email || "U").charAt(0).toUpperCase()}</Typography.TitleSmall></View>
        <View style={styles.copy}><Typography.LabelLarge>{user?.displayName || "Tu perfil"}</Typography.LabelLarge>{user?.email ? <Typography.Caption styles={styles.secondary}>{user.email}</Typography.Caption> : null}</View>
      </View>
      <View style={styles.options}>
        <Pressable onPress={() => { setVisible(false); navigation.navigate("Configuration"); }} accessibilityRole="button" style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
          <Feather name="settings" size={21} color={colors.textSecondary} importantForAccessibility="no" />
          <View style={styles.copy}><Typography.BodyMedium>Configuración</Typography.BodyMedium><Typography.Caption styles={styles.secondary}>Perfil, espacio y preferencias</Typography.Caption></View>
          <Feather name="chevron-right" size={17} color={colors.textMuted} importantForAccessibility="no" />
        </Pressable>
        <Pressable onPress={confirmLogout} accessibilityRole="button" style={({ pressed }) => [styles.option, styles.logout, pressed && styles.pressed]}>
          <Feather name="log-out" size={21} color={colors.textSecondary} importantForAccessibility="no" />
          <Typography.BodyMedium styles={styles.copy}>Cerrar sesión</Typography.BodyMedium>
        </Pressable>
      </View>
    </BottomSheet>
  </>;
}

const styles = StyleSheet.create({ trigger: { minWidth: 48, minHeight: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(226,255,242,0.07)" }, identity: { flexDirection: "row", alignItems: "center", gap: 12, padding: 20 }, avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brandSubtle, alignItems: "center", justifyContent: "center" }, copy: { flex: 1, gap: 4 }, secondary: { color: colors.textSecondary }, options: { paddingHorizontal: 20 }, option: { flexDirection: "row", alignItems: "center", minHeight: 72, paddingVertical: 12, gap: 14 }, logout: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderDefault }, pressed: { opacity: 0.65 } });
