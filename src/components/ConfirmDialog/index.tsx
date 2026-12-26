import React from "react";
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Typography from "../Typography";
import { AppButton } from "../AppButton";
import { FlexBox } from "../FlexBox";
import { color } from "@/src/shared/theme/colors";
import { darkTheme } from "@/src/shared/theme/semantic";

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "destructive";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Anexo §6.1 (primitiva obligatoria) y §7.3 ("acciones destructivas"):
// "Eliminar" deja de compartir jerarquía visual con "Editar" en un popover
// genérico; la confirmación nombra el elemento y explica la consecuencia
// (ambas responsabilidad del caller vía `title`/`message`, no de este
// componente); el CTA usa texto explícito ("Deshacer pago", nunca
// "Confirmar"). `tone="destructive"` (default) tiñe el CTA de negativo
// (`AppButton tone="destructive"`, S-06.5) para acciones que revierten un
// registro financiero ya hecho; `tone="default"` queda disponible para una
// confirmación no destructiva futura sin duplicar el componente.
export const ConfirmDialog = ({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancelar",
  tone = "destructive",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.3;
  const handleCancel = () => {
    if (!loading) onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleCancel}>
      <View style={styles.overlay}>
        {/* Behind the card, not around it: a screen reader would read the whole dialog as one element. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={handleCancel} accessible={false} importantForAccessibility="no" />
        <View style={styles.card} accessibilityViewIsModal>
          <Typography.H6.SemiBold accessibilityRole="header">{title}</Typography.H6.SemiBold>
          <Typography.BodyLarge styles={styles.message}>{message}</Typography.BodyLarge>
          <FlexBox style={[styles.actions, stacked && styles.stacked]}>
            <View style={!stacked && styles.half}>
              <AppButton
                variant="secondary"
                title={cancelLabel}
                onPress={onCancel}
                disabled={loading}
              />
            </View>
            <View style={!stacked && styles.half}>
              <AppButton
                variant={tone === "destructive" ? "destructive" : "primary"}
                title={confirmLabel}
                onPress={onConfirm}
                loading={loading}
              />
            </View>
          </FlexBox>
        </View>
      </View>
    </Modal>
  );
};

export default ConfirmDialog;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: darkTheme.colors.overlay,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.borderSubtle,
    borderRadius: 12,
    padding: 20,
  },
  message: {
    color: color.textSecondary,
    marginTop: 8,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  stacked: { flexDirection: "column-reverse" },
  half: { flex: 1 },
});
