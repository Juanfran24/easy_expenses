import React, { useState } from "react";
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";
import { privacyPolicyUrl } from "./notice";

const colors = darkTheme.colors;
const authorization = "Autorizo el tratamiento de mis datos para estas finalidades.";

export function PrivacyNotice({ checked, onToggle, disabled, onLinkError }: {
  checked?: boolean;
  onToggle?: () => void;
  disabled?: boolean;
  onLinkError?: (failed: boolean) => void;
}) {
  const [linkError, setLinkError] = useState(false);
  const url = privacyPolicyUrl();

  const open = async () => {
    if (!url) return;
    try {
      await Linking.openURL(url);
      setLinkError(false);
      onLinkError?.(false);
    } catch {
      setLinkError(true);
      onLinkError?.(true);
    }
  };

  return (
    <View style={styles.notice}>
      <Typography.TitleMedium accessibilityRole="header">Uso de tus datos</Typography.TitleMedium>
      <Typography.BodyMedium styles={styles.description}>
        Usamos tus datos de cuenta para darte acceso a Easy Expenses y sincronizar tus registros. Si compartes un Hogar, sus integrantes pueden consultar los datos de ese espacio según su rol.
      </Typography.BodyMedium>
      <Pressable accessibilityRole="link" disabled={!url} onPress={() => void open()} style={styles.link}>
        <Typography.LabelMedium styles={styles.linkText}>Leer la política de privacidad</Typography.LabelMedium>
      </Pressable>
      {!url || linkError ? (
        <Typography.BodyMedium accessibilityRole="alert" styles={styles.description}>
          No pudimos abrir la política de privacidad.
        </Typography.BodyMedium>
      ) : null}
      {onToggle ? (
        <Pressable accessibilityRole="checkbox" accessibilityLabel={authorization}
          accessibilityState={{ checked: !!checked, disabled: !!disabled || !url }}
          disabled={disabled || !url} onPress={onToggle} style={styles.checkbox}>
          <Feather name={checked ? "check-square" : "square"} size={22} color={colors.brandText} />
          <Typography.BodyMedium styles={styles.checkboxText}>{authorization}</Typography.BodyMedium>
        </Pressable>
      ) : null}
    </View>
  );
}

export function PrivacyNoticeDialog({ onCancel, onAuthorize }: {
  onCancel: () => void;
  onAuthorize: () => void;
}) {
  const [linkError, setLinkError] = useState(false);
  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <ScrollView style={styles.dialog} contentContainerStyle={styles.dialogContent} accessibilityViewIsModal>
          <PrivacyNotice onLinkError={setLinkError} />
          <AppButton title="Autorizar y continuar" disabled={!privacyPolicyUrl() || linkError} onPress={onAuthorize} />
          <AppButton title="Cancelar" variant="text" onPress={onCancel} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  notice: { gap: 8 },
  description: { color: colors.textSecondary },
  link: { minHeight: 48, alignSelf: "flex-start", justifyContent: "center" },
  linkText: { color: colors.brandText, textDecorationLine: "underline" },
  checkbox: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48 },
  checkboxText: { flex: 1 },
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "#000B" },
  dialog: { flexGrow: 0, width: "100%", maxWidth: 420, borderRadius: 16, backgroundColor: colors.surfaceBase },
  dialogContent: { padding: 20, gap: 12 },
});
