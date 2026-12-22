import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { StatusBadge, type StatusBadgeTone } from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import { CHANNELS } from "@/src/features/bank-alerts/detection/access";
import { useDetectionChannel, type ChannelStatus } from "@/src/features/bank-alerts/detection/useDetectionChannel";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { useActiveSpace } from "@/src/features/spaces";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import { Navigation } from "@/src/utils";
import { isChannelAvailable, type BankAlertChannel } from "../../../modules/bank-alerts";

const { colors } = darkTheme;

// The disclosure is what the person consents to: changing it needs a new consent version.
const CHANNEL_COPY: Record<BankAlertChannel, { title: string; summary: string; disclosure: string[] }> = {
  push: {
    title: "Notificaciones de apps bancarias",
    summary: "Detecta los movimientos que avisan Nu y Nequi.",
    disclosure: [
      "Easy Expenses leerá las notificaciones de Nu y Nequi para detectar compras y transferencias, incluso con la app cerrada. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Solo se registra lo que tú confirmes.",
      "Android te pedirá acceso a todas las notificaciones. Easy Expenses ignora las de otras apps.",
    ],
  },
  sms: {
    title: "SMS del banco",
    summary: "Detecta los movimientos que tu banco avisa por SMS.",
    disclosure: [
      "Easy Expenses recibirá los SMS nuevos para detectar alertas de tu banco, incluso con la app cerrada. No lee tus mensajes anteriores. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Solo se registra lo que tú confirmes.",
    ],
  },
};

const STATUS: Record<ChannelStatus, { label: string; tone: StatusBadgeTone; icon?: "check-circle" | "error-outline" | "remove-circle-outline" }> = {
  loading: { label: "Comprobando…", tone: "neutral" },
  on: { label: "Activada", tone: "positive", icon: "check-circle" },
  off: { label: "Desactivada", tone: "neutral", icon: "remove-circle-outline" },
  missingAccess: { label: "Falta el permiso de Android", tone: "warning", icon: "error-outline" },
};

function ChannelCard({ channel }: { channel: BankAlertChannel }) {
  const { title, summary, disclosure } = CHANNEL_COPY[channel];
  const {
    status, error, busy, canActivate, activate, openAccessSettings, wouldDeleteDrafts, deactivate,
  } = useDetectionChannel(channel);
  const permission = useNotificationPermission();
  const [disclosing, setDisclosing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const noNotices = (status === "on" || status === "missingAccess")
    && !!permission.data && permission.data.status !== "granted";
  const sheetVisible = disclosing && canActivate;

  const turnOff = async () => {
    if (await wouldDeleteDrafts()) setConfirming(true);
    else await deactivate();
  };
  const accept = async () => {
    if (await activate()) setDisclosing(false);
  };
  const confirmTurnOff = async () => {
    await deactivate();
    setConfirming(false);
  };
  const errorText = error ? (
    <Typography.BodyMedium accessibilityRole="alert" accessibilityLiveRegion="assertive">{error}</Typography.BodyMedium>
  ) : null;

  return (
    <View style={styles.card}>
      {status === "missingAccess" ? (
        <Typography.LabelLarge accessibilityRole="header">{title}</Typography.LabelLarge>
      ) : (
        <View style={styles.switchRow}>
          <AppSwitch label={title} value={status === "on"} accessibilityHint={summary}
            disabled={busy || status === "loading" || (status === "off" && !canActivate)}
            onValueChange={(value) => { if (value) setDisclosing(true); else void turnOff(); }} />
        </View>
      )}
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${title}: ${STATUS[status].label}`}>
        <StatusBadge {...STATUS[status]} />
      </View>
      <Typography.BodyMedium styles={styles.muted}>{summary}</Typography.BodyMedium>
      {status === "missingAccess" ? (
        <View style={styles.actions}>
          <AppButton title="Abrir Ajustes" loading={busy} disabled={!canActivate} onPress={() => void openAccessSettings()} />
          <AppButton title="Desactivar" variant="secondary" disabled={busy} onPress={() => void turnOff()} />
        </View>
      ) : null}
      {noNotices ? (
        <Typography.BodyMedium styles={styles.warning}>
          Las alertas aparecerán en Por revisar, pero no recibirás avisos.
        </Typography.BodyMedium>
      ) : null}
      {sheetVisible ? null : errorText}

      {sheetVisible ? (
        <BottomSheet visible title="Detecta tus movimientos" dismissible={!busy} onClose={() => setDisclosing(false)}>
          <ScrollView contentContainerStyle={styles.sheet}>
            {disclosure.map((paragraph) => <Typography.BodyMedium key={paragraph}>{paragraph}</Typography.BodyMedium>)}
            {errorText}
            <AppButton title="Activar" loading={busy} onPress={() => void accept()} />
            <AppButton title="Ahora no" variant="secondary" disabled={busy} onPress={() => setDisclosing(false)} />
          </ScrollView>
        </BottomSheet>
      ) : null}
      {confirming ? (
        <ConfirmDialog visible title="Desactivar detección" loading={busy}
          message="Se borrarán las alertas que tienes por revisar. Los movimientos que ya guardaste no cambian."
          confirmLabel="Desactivar" cancelLabel="Cancelar"
          onCancel={() => setConfirming(false)} onConfirm={() => void confirmTurnOff()} />
      ) : null}
    </View>
  );
}

export default function BankAlertDetection() {
  const navigation = Navigation();
  const { activeSpace } = useActiveSpace();
  const space = activeSpace?.space;
  const unsupportedSpace = !!space && (space.type !== "personal" || space.baseCurrency !== "COP");
  const channels = CHANNELS.filter(isChannelAvailable);

  return (
    <ScreenScaffold
      scroll
      horizontalPadding={spacing[16]}
      contentContainerStyle={styles.screen}
      background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}
    >
      <ScreenBackHeader title="Detección de movimientos" onBack={() => navigation.goBack()} />
      {channels.length === 0 ? (
        <Typography.BodyMedium styles={styles.muted}>
          Esta versión de la app no incluye la detección de movimientos.
        </Typography.BodyMedium>
      ) : <>
        <Typography.BodyMedium styles={styles.muted}>
          Easy Expenses detecta las alertas de tu banco y las deja en Por revisar. Tú decides cuáles registrar.
        </Typography.BodyMedium>
        {unsupportedSpace ? (
          <Typography.BodyMedium>
            La detección solo funciona en el espacio Personal en pesos colombianos (COP). No puedes activarla desde el espacio actual.
          </Typography.BodyMedium>
        ) : null}
        {channels.map((channel) => <ChannelCard key={channel} channel={channel} />)}
      </>}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 16, paddingBottom: 32, width: "100%", maxWidth: 640, alignSelf: "center" },
  card: {
    gap: 12, padding: 16, borderRadius: 14, borderWidth: 1,
    borderColor: colors.borderSubtle, backgroundColor: colors.surfaceCard,
  },
  switchRow: { minHeight: 48, justifyContent: "center" },
  actions: { gap: 8 },
  sheet: { padding: spacing[20], gap: spacing[16] },
  muted: { color: colors.textMuted },
  warning: { color: colors.warning },
});
