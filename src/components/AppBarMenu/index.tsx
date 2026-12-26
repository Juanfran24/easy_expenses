import React, { useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { BottomSheet } from "../BottomSheet";
import Typography from "../Typography";
import { Navigation } from "@/src/utils";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useLogoutConfirmation } from "@/src/context/AuthContext/useLogoutConfirmation";
import { darkTheme } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

export default function AppBarMenu() {
  const [visible, setVisible] = useState(false);
  const logoutRequested = useRef(false);
  const navigation = Navigation();
  const { user, handleLogout } = useAuth();
  const { requestLogout, loggingOut, dialog } = useLogoutConfirmation(handleLogout);
  const confirmLogout = () => {
    setVisible(false);
    // iOS debe terminar de cerrar la hoja antes de presentar el siguiente Modal.
    if (Platform.OS === "ios") logoutRequested.current = true;
    else requestLogout();
  };
  const handleMenuDismiss = () => {
    if (!logoutRequested.current) return;
    logoutRequested.current = false;
    requestLogout();
  };

  return <>
    <Pressable onPress={() => setVisible(true)} disabled={loggingOut} accessibilityRole="button" accessibilityLabel="Opciones de la aplicación" accessibilityState={{ expanded: visible, disabled: loggingOut, busy: loggingOut }} style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}>
      <Feather name="menu" size={23} color={colors.textPrimary} />
    </Pressable>
    <BottomSheet visible={visible} onClose={() => setVisible(false)} onDismiss={handleMenuDismiss} title="Tu cuenta">
      <View style={styles.identity}>
        <View style={styles.avatar}><Typography.TitleSmall styles={{ color: colors.textPrimary }}>{(user?.displayName?.trim() || user?.email || "U").charAt(0).toUpperCase()}</Typography.TitleSmall></View>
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
    {dialog}
  </>;
}

const styles = StyleSheet.create({
  trigger: { minWidth: 48, minHeight: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: darkTheme.colors.borderSubtle, backgroundColor: darkTheme.colors.surfaceElevated },
  identity: { flexDirection: "row", alignItems: "center", gap: 12, padding: 20 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceElevated, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 4 },
  secondary: { color: colors.textSecondary },
  options: { paddingHorizontal: 20 },
  option: { flexDirection: "row", alignItems: "center", minHeight: 72, paddingVertical: 12, gap: 14 },
  logout: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderDefault },
  pressed: { opacity: 0.65 },
});
