import React, { useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { updateProfile } from "firebase/auth";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { TextField } from "@/src/components/TextField";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useActiveSpace } from "@/src/features/spaces";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { auth } from "@/src/database";
import { darkTheme } from "@/src/shared/theme/semantic";
import { Navigation } from "@/src/utils";
import { HouseholdMembershipActions } from "./HouseholdMembershipActions";

const { colors } = darkTheme;
type RowProps = { icon: React.ComponentProps<typeof Feather>["name"]; title: string; subtitle?: string; value?: string; onPress?: () => void; disabled?: boolean };

function SettingsRow({ icon, title, subtitle, value, onPress, disabled }: RowProps) {
  const content = <>
    <Feather name={icon} size={20} color={colors.textSecondary} importantForAccessibility="no" />
    <View style={styles.rowCopy}><Typography.BodyMedium>{title}</Typography.BodyMedium>{subtitle ? <Typography.Caption styles={styles.secondary}>{subtitle}</Typography.Caption> : null}</View>
    {value ? <Typography.LabelMedium styles={styles.value}>{value}</Typography.LabelMedium> : null}
    {onPress && !disabled ? <Feather name="chevron-right" size={16} color={colors.textMuted} importantForAccessibility="no" /> : null}
  </>;
  return onPress || disabled ? <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && { opacity: 0.6 }]}>{content}</Pressable> : <View style={styles.row}>{content}</View>;
}

export default function Configuration() {
  const navigation = Navigation();
  const { user, handleLogout } = useAuth();
  const { activeSpace, spaces } = useActiveSpace();
  const permission = useNotificationPermission();
  const [savedName, setSavedName] = useState(user?.displayName ?? "");
  const [username, setUsername] = useState(savedName);
  const [editingName, setEditingName] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const saveName = async () => {
    if (!auth.currentUser) { setNameError("Inicia sesión de nuevo para editar tu perfil."); return; }
    setSaving(true); setNameError(undefined);
    try { await updateProfile(auth.currentUser, { displayName: username }); setSavedName(username); setEditingName(false); }
    catch { setNameError("No pudimos guardar el nombre. Inténtalo de nuevo."); }
    finally { setSaving(false); }
  };
  const logout = async () => {
    setLoggingOut(true);
    try { await handleLogout(); }
    catch { Alert.alert("No se pudo cerrar sesión", "Inténtalo de nuevo. Tu sesión sigue abierta."); }
    finally { setLoggingOut(false); }
  };
  const confirmLogout = () => Alert.alert("Cerrar sesión", "Tus datos guardados no se eliminarán. ¿Quieres salir de tu cuenta?", [{ text: "Cancelar", style: "cancel" }, { text: "Cerrar sesión", onPress: () => void logout() }]);
  const openSettings = async () => { try { await Linking.openSettings(); } catch { Alert.alert("No pudimos abrir Ajustes", "Abre los ajustes de tu dispositivo y busca Easy Expenses."); } };
  const notificationLabel = permission.isLoading ? "Comprobando permiso…" : permission.isError ? "No se pudo consultar el permiso" : permission.data?.status === "granted" ? "Activadas" : permission.data?.status === "denied" ? "Desactivadas" : "Permiso no solicitado";

  return <ScreenScaffold scroll showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} background={<LinearGradient colors={["#235B50", "#123A33", "#090D16"]} style={StyleSheet.absoluteFill} />}>
    <View style={styles.header}>
      <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Volver" style={({ pressed }) => [styles.back, pressed && styles.pressed]}><Feather name="arrow-left" size={22} color={colors.textPrimary} /></Pressable>
      <Typography.TitleMedium accessibilityRole="header">Configuración</Typography.TitleMedium>
    </View>
    <View style={styles.profile}>
      <View style={styles.avatar}><Typography.TitleLarge styles={styles.accent}>{(savedName.trim() || user?.email || "U").charAt(0).toUpperCase()}</Typography.TitleLarge></View>
      <View style={styles.profileCopy}><Typography.TitleSmall>{savedName || "Tu perfil"}</Typography.TitleSmall>{user?.email ? <Typography.Caption styles={styles.heroSecondary}>{user.email}</Typography.Caption> : null}</View>
      <Pressable onPress={() => { setUsername(savedName); setNameError(undefined); setEditingName((value) => !value); }} disabled={saving} accessibilityRole="button" accessibilityLabel="Editar nombre del perfil" accessibilityState={{ expanded: editingName, disabled: saving }} style={styles.edit}><Feather name="edit-2" size={18} color={colors.brandText} /></Pressable>
    </View>

    <View style={styles.surface}>
      {editingName ? <View style={styles.editor}>
        <TextField label="Nombre de usuario" value={username} onChangeText={setUsername} errorText={nameError} disabled={saving} />
        <View style={styles.editActions}><AppButton title="Guardar nombre" onPress={saveName} loading={saving} /><AppButton variant="text" title="Cancelar" disabled={saving} onPress={() => { setEditingName(false); setUsername(savedName); }} /></View>
      </View> : null}

      <View style={styles.section}>
        <Typography.Caption styles={styles.sectionLabel}>TU ESPACIO</Typography.Caption>
        <SpaceSwitcher variant="home" />
        <View style={styles.metadata}>
          <View style={styles.metadataItem}><Typography.Caption styles={styles.secondary}>Moneda</Typography.Caption><Typography.LabelMedium>{activeSpace?.space.baseCurrency ?? "—"}</Typography.LabelMedium></View>
          <View style={styles.metadataItem}><Typography.Caption styles={styles.secondary}>Zona horaria</Typography.Caption><Typography.LabelMedium>{activeSpace?.space.timezone ?? "Cargando…"}</Typography.LabelMedium></View>
        </View>
        <Typography.Caption styles={styles.muted}>La moneda y la zona horaria se establecen al crear el espacio y no se pueden cambiar.</Typography.Caption>
        {user && activeSpace?.space.type === "household" ? <HouseholdMembershipActions
          key={JSON.stringify([user.uid, activeSpace.space.id])}
          uid={user.uid}
          entry={activeSpace}
          personalSpaceId={spaces.find(({ space }) => space.type === "personal")?.space.id ?? null}
        /> : null}
      </View>

      <View style={styles.section}>
        <Typography.Caption styles={styles.sectionLabel}>ORGANIZA TU DINERO</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="credit-card" title="Cuentas" subtitle="Dónde guardas tu dinero" onPress={() => navigation.navigate("Accounts")} />
          <SettingsRow icon="grid" title="Categorías" subtitle="Cómo organizas ingresos y gastos" onPress={() => navigation.navigate("CategoryManagement")} />
        </View>
      </View>

      <View style={styles.section}>
        <Typography.Caption styles={styles.sectionLabel}>PREFERENCIAS</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="bell" title="Notificaciones" subtitle={notificationLabel} onPress={() => void openSettings()} />
        </View>
        <Typography.Caption styles={styles.muted}>Gestiona los permisos desde los ajustes del dispositivo. Los recordatorios se configuran en cada pago programado.</Typography.Caption>
      </View>

      <View style={styles.section}>
        <Typography.Caption styles={styles.sectionLabel}>ACCESO Y DATOS</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="log-out" title={loggingOut ? "Cerrando sesión…" : "Cerrar sesión"} onPress={confirmLogout} disabled={loggingOut} />
          <SettingsRow icon="trash-2" title="Eliminar cuenta de usuario" subtitle="Esta función todavía no está disponible" disabled />
        </View>
      </View>
    </View>
  </ScreenScaffold>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, flexGrow: 1 }, header: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 8 }, back: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(226,255,242,0.1)" }, profile: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 28, paddingHorizontal: 4 }, avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(226,255,242,0.1)", alignItems: "center", justifyContent: "center" }, accent: { color: colors.brandText }, profileCopy: { flex: 1, gap: 6 }, heroSecondary: { color: "#BBD5CC" }, edit: { width: 48, height: 48, alignItems: "center", justifyContent: "center" }, surface: { flexGrow: 1, backgroundColor: colors.surfaceBase, borderTopLeftRadius: 32, borderTopRightRadius: 32, marginHorizontal: -16, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40, gap: 28 }, section: { gap: 12 }, sectionLabel: { color: colors.textMuted, fontSize: 11, letterSpacing: 1.2, fontFamily: "Sora_SemiBold" }, secondary: { color: colors.textSecondary }, muted: { color: colors.textMuted }, metadata: { flexDirection: "row", flexWrap: "wrap", gap: 20, paddingVertical: 4 }, metadataItem: { gap: 4, flexGrow: 1, flexBasis: 100 }, group: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSubtle }, row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderSubtle }, rowCopy: { flex: 1, gap: 4 }, value: { color: colors.textSecondary, flexShrink: 1 }, editor: { gap: 16 }, editActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 16 }, pressed: { opacity: 0.65 },
});
