import { APP_NAME } from "@/src/config/brand";
import React, { useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { updateProfile } from "firebase/auth";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { TextField } from "@/src/components/TextField";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useActiveSpace } from "@/src/features/spaces";
import { timezoneLabel } from "@/src/features/spaces/timezoneLabel";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useOpenAccountDeletion } from "@/src/features/account-deletion/entry";
import { privacyPolicyUrl, termsUrl } from "@/src/features/privacy-consent/notice";
import { contactSupport } from "@/src/features/support/contactSupport";
import { useLogoutConfirmation } from "@/src/context/AuthContext/useLogoutConfirmation";
import { auth } from "@/src/database";
import { darkTheme, immersiveChrome, immersiveGradient } from "@/src/shared/theme/semantic";
import { Navigation } from "@/src/utils";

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
  const openAccountDeletion = useOpenAccountDeletion();
  const { activeSpace } = useActiveSpace();
  const permission = useNotificationPermission();
  const [savedName, setSavedName] = useState(user?.displayName ?? "");
  const [username, setUsername] = useState(savedName);
  const [editingName, setEditingName] = useState(false);
  const [saving, setSaving] = useState(false);
  const logout = useLogoutConfirmation(handleLogout);
  const [nameError, setNameError] = useState<string>();
  const discard = useDiscardChanges(navigation, [username], editingName);
  const notifySuccess = useSuccessNotice();
  const closeEditor = () => { setEditingName(false); setUsername(savedName); setNameError(undefined); };
  const saveName = async () => {
    if (!auth.currentUser) { setNameError("Inicia sesión de nuevo para cambiar tu nombre."); return; }
    setSaving(true); setNameError(undefined);
    try { await updateProfile(auth.currentUser, { displayName: username }); discard.markSaved(); setSavedName(username); setEditingName(false); notifySuccess("Nombre guardado"); }
    catch { setNameError("No pudimos guardar el nombre. Inténtalo de nuevo."); }
    finally { setSaving(false); }
  };
  const openSettings = async () => { try { await Linking.openSettings(); } catch { AppDialog.alert("No pudimos abrir Ajustes", `Abre los ajustes de tu teléfono y busca ${APP_NAME}.`); } };
  const openPage = async (url: string | undefined, name: string) => {
    try { if (!url) throw new Error("Sin dirección"); await Linking.openURL(url); }
    catch { AppDialog.alert(`No pudimos abrir ${name}`, "Inténtalo de nuevo en un momento."); }
  };
  const notificationLabel = permission.isLoading ? "Comprobando permiso…" : permission.isError ? "No se pudo consultar el permiso" : permission.data?.status === "granted" ? "Activadas" : permission.data?.status === "denied" ? "Desactivadas" : "Sin activar";

  return <ScreenScaffold scroll showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}>
    {discard.dialog}
    {logout.dialog}
    <ScreenBackHeader title="Configuración" onBack={() => navigation.goBack()} />
    <View style={styles.profile}>
      <View style={styles.avatar}><Typography.TitleLarge styles={styles.accent}>{(savedName.trim() || user?.email || "U").charAt(0).toUpperCase()}</Typography.TitleLarge></View>
      <View style={styles.profileCopy}><Typography.TitleSmall>{savedName || "Tu perfil"}</Typography.TitleSmall>{user?.email ? <Typography.Caption styles={styles.heroSecondary}>{user.email}</Typography.Caption> : null}</View>
      <Pressable onPress={() => { if (editingName) discard.request(closeEditor); else setEditingName(true); }} disabled={saving} accessibilityRole="button" accessibilityLabel="Editar nombre del perfil" accessibilityState={{ expanded: editingName, disabled: saving }} style={styles.edit}><Feather name="edit-2" size={18} color={colors.brandText} /></Pressable>
    </View>

    <View style={styles.surface}>
      {editingName ? <View style={styles.editor}>
        <TextField label="Tu nombre" value={username} onChangeText={setUsername} errorText={nameError} disabled={saving} />
        <View style={styles.editActions}><AppButton title="Guardar nombre" onPress={saveName} loading={saving} /><AppButton variant="text" title="Cancelar" disabled={saving} onPress={() => discard.request(closeEditor)} /></View>
      </View> : null}

      <View style={styles.section}>
        <Typography.Caption accessibilityRole="header" styles={styles.sectionLabel}>TU ESPACIO</Typography.Caption>
        <SpaceSwitcher variant="home" />
        <View style={styles.metadata}>
          <View style={styles.metadataItem}><Typography.Caption styles={styles.secondary}>Moneda</Typography.Caption><Typography.LabelMedium>{activeSpace?.space.baseCurrency ?? "—"}</Typography.LabelMedium></View>
          <View style={styles.metadataItem}><Typography.Caption styles={styles.secondary}>Zona horaria</Typography.Caption><Typography.LabelMedium>{activeSpace ? timezoneLabel(activeSpace.space.timezone) : "Cargando…"}</Typography.LabelMedium></View>
        </View>
        <Typography.Caption styles={styles.muted}>La moneda y la hora se eligen al crear el espacio y no se pueden cambiar.</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="layers" title="Espacios" subtitle="Consulta tus espacios o acepta una invitación" onPress={() => navigation.navigate("Spaces")} />
        </View>
      </View>

      <View style={styles.section}>
        <Typography.Caption accessibilityRole="header" styles={styles.sectionLabel}>ORGANIZA TU DINERO</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="credit-card" title="Cuentas" subtitle="Dónde guardas tu dinero" onPress={() => navigation.navigate("Accounts")} />
          <SettingsRow icon="grid" title="Categorías" subtitle="Cómo organizas ingresos y gastos" onPress={() => navigation.navigate("CategoryManagement")} />
        </View>
      </View>

      <View style={styles.section}>
        <Typography.Caption accessibilityRole="header" styles={styles.sectionLabel}>PREFERENCIAS</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="bell" title="Notificaciones" subtitle={notificationLabel} onPress={() => void openSettings()} />
          {Platform.OS === "android" ? <SettingsRow icon="zap" title="Detección de movimientos" subtitle="Registra más fácil lo que avisa tu banco" onPress={() => navigation.navigate("BankAlertDetection")} /> : null}
        </View>
        <Typography.Caption styles={styles.muted}>Las notificaciones se activan en los ajustes del teléfono. Los recordatorios se eligen en cada pago programado.</Typography.Caption>
      </View>

      <View style={styles.section}>
        <Typography.Caption accessibilityRole="header" styles={styles.sectionLabel}>ACCESO Y DATOS</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="log-out" title={logout.loggingOut ? "Cerrando sesión…" : "Cerrar sesión"} onPress={logout.requestLogout} disabled={logout.loggingOut} />
          <SettingsRow icon="trash-2" title="Eliminar cuenta" subtitle="Revisa qué se eliminará y qué pasa con tus otros espacios." onPress={() => openAccountDeletion()} />
        </View>
      </View>

      <View style={styles.section}>
        <Typography.Caption accessibilityRole="header" styles={styles.sectionLabel}>AYUDA Y PRIVACIDAD</Typography.Caption>
        <View style={styles.group}>
          <SettingsRow icon="mail" title="Escribir a soporte" subtitle="Cuéntanos qué falló o qué no se entiende" onPress={() => void contactSupport("help")} />
          <SettingsRow icon="lock" title="Política de privacidad" onPress={() => void openPage(privacyPolicyUrl(), "la política de privacidad")} />
          <SettingsRow icon="file-text" title="Términos de uso" onPress={() => void openPage(termsUrl(), "los Términos de uso")} />
        </View>
      </View>
    </View>
  </ScreenScaffold>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, flexGrow: 1 },
  profile: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 28, paddingHorizontal: 4 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: immersiveChrome.surface, alignItems: "center", justifyContent: "center" },
  accent: { color: colors.brandText },
  profileCopy: { flex: 1, gap: 6 },
  heroSecondary: { color: colors.textSecondary },
  edit: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  surface: { flexGrow: 1, backgroundColor: colors.surfaceBase, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginHorizontal: -16, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40, gap: 28 },
  section: { gap: 12 },
  sectionLabel: { color: colors.textMuted, fontSize: 14, fontFamily: "Figtree_SemiBold" },
  secondary: { color: colors.textSecondary },
  muted: { color: colors.textMuted },
  metadata: { flexDirection: "row", flexWrap: "wrap", gap: 20, paddingVertical: 4 },
  metadataItem: { gap: 4, flexGrow: 1, flexBasis: 100 },
  group: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSubtle },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderSubtle },
  rowCopy: { flex: 1, gap: 4 },
  value: { color: colors.textSecondary, flexShrink: 1 },
  editor: { gap: 16 },
  editActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 16 },
  pressed: { opacity: 0.65 },
});
