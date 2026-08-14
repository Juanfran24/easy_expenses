import React from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Typography from "../Typography";
import { AppButton } from "../AppButton";
import { FlexBox } from "../FlexBox";
import colors from "@/src/constants/colors";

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
  const handleCancel = () => {
    if (!loading) onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleCancel}>
      <Pressable
        style={styles.overlay}
        onPress={handleCancel}
        accessibilityLabel="Cerrar"
      >
        <Pressable style={styles.card} onPress={() => {}}>
          <Typography.H6.SemiBold>{title}</Typography.H6.SemiBold>
          <Typography.P4.Regular styles={styles.message}>{message}</Typography.P4.Regular>
          <FlexBox style={styles.actions}>
            <View style={{ flex: 1 }}>
              <AppButton
                variant="outlined"
                title={cancelLabel}
                onPress={onCancel}
                disabled={loading}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton
                variant="contained"
                tone={tone === "destructive" ? "destructive" : "primary"}
                title={loading ? "Procesando..." : confirmLabel}
                onPress={onConfirm}
                disabled={loading}
              />
            </View>
          </FlexBox>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

export default ConfirmDialog;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: colors.backgrounds.light,
    borderRadius: 12,
    padding: 20,
  },
  message: {
    color: colors.textsAndIcons.dark,
    marginTop: 8,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
});
