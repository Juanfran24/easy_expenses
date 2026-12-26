import { APP_NAME } from "@/src/config/brand";
import React, { useState } from "react";
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import { ExternalLink } from "@/src/components/ExternalLink";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";
import { privacyPolicyUrl, termsUrl } from "./notice";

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
        {`Usamos tus datos de cuenta para darte acceso a ${APP_NAME} y sincronizar tus registros. Si compartes un espacio, sus integrantes pueden consultar los datos de ese espacio según su rol.`}
      </Typography.BodyMedium>
      <ExternalLink label="Leer la política de privacidad" disabled={!url} onPress={() => void open()} />
      {!url || linkError ? (
        <Typography.BodyMedium accessibilityRole="alert" styles={styles.description}>
          No pudimos abrir la política de privacidad.
        </Typography.BodyMedium>
      ) : null}
      {onToggle ? (
        <Pressable accessibilityRole="checkbox" accessibilityLabel={authorization}
          accessibilityState={{ checked: !!checked, disabled: !!disabled || !url }}
          disabled={disabled || !url} onPress={onToggle} style={styles.checkbox}>
          <Feather name={checked ? "check-square" : "square"} size={22} color={checked ? colors.brandPrimary : colors.textMuted} />
          <Typography.BodyMedium styles={styles.checkboxText}>{authorization}</Typography.BodyMedium>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Accepted by creating the account: unlike the data authorization, it has no checkbox and is not recorded. */
export function TermsNotice() {
  const [linkError, setLinkError] = useState(false);
  const url = termsUrl();

  const open = async () => {
    if (!url) return;
    try {
      await Linking.openURL(url);
      setLinkError(false);
    } catch {
      setLinkError(true);
    }
  };

  return (
    <View>
      <Pressable accessibilityRole="link" accessibilityLabel="Al crear tu cuenta aceptas los Términos de uso" accessibilityHint="Se abre en el navegador"
        accessibilityState={{ disabled: !url }} disabled={!url} onPress={open} style={({ pressed }) => [styles.terms, pressed && styles.pressed]}>
        <Typography.BodyMedium styles={styles.description}>
          Al crear tu cuenta aceptas los <Typography.BodyMedium styles={styles.termsLink}>Términos de uso</Typography.BodyMedium>
        </Typography.BodyMedium>
      </Pressable>
      {linkError ? (
        <Typography.BodyMedium accessibilityRole="alert" styles={styles.description}>No pudimos abrir los Términos de uso.</Typography.BodyMedium>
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
          <TermsNotice />
          <AppButton title="Autorizar y continuar" disabled={!privacyPolicyUrl() || linkError} onPress={onAuthorize} />
          <AppButton title="Cancelar" variant="secondary" onPress={onCancel} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  notice: { gap: 8 },
  description: { color: colors.textSecondary },
  checkbox: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48 },
  checkboxText: { flex: 1 },
  terms: { minHeight: 48, justifyContent: "center" },
  termsLink: { color: colors.textPrimary, textDecorationLine: "underline" },
  pressed: { opacity: 0.6 },
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.overlay },
  dialog: { flexGrow: 0, width: "100%", maxWidth: 420, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.surfaceCard },
  dialogContent: { padding: 20, gap: 12 },
});
