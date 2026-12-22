import React, { useState } from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { StatusBadge, type StatusBadgeTone } from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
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
      "Easy Expenses leerá las notificaciones de Nu y Nequi para detectar compras y transferencias, incluso con la app cerrada. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Los datos detectados, como el monto, la fecha, el comercio y los últimos dígitos de la cuenta, se guardan cifrados en tu teléfono para que los revises. Caducan a las 72 horas y se borran la próxima vez que abras la app. Solo se registra lo que tú confirmes.",
      "Android te pedirá acceso a todas las notificaciones. Easy Expenses ignora las de otras apps.",
    ],
  },
  sms: {
    title: "SMS del banco",
    summary: "Detecta los movimientos que tu banco avisa por SMS.",
    disclosure: [
      "Easy Expenses recibirá los SMS nuevos para detectar alertas de tu banco, incluso con la app cerrada. Android le entregará todos los SMS nuevos, también los personales; Easy Expenses descarta los que no son movimientos bancarios. No lee tus mensajes anteriores. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Los datos detectados, como el monto, la fecha, el comercio y los últimos dígitos de la cuenta, se guardan cifrados en tu teléfono para que los revises. Caducan a las 72 horas y se borran la próxima vez que abras la app. Solo se registra lo que tú confirmes.",
    ],
  },
};

const STATUS: Record<ChannelStatus, { label: string; tone: StatusBadgeTone; icon?: "check-circle" | "error-outline" | "remove-circle-outline" }> = {
  loading: { label: "Comprobando…", tone: "neutral" },
  on: { label: "Activada", tone: "positive", icon: "check-circle" },
  off: { label: "Desactivada", tone: "neutral", icon: "remove-circle-outline" },
  missingAccess: { label: "Falta el permiso de Android", tone: "warning", icon: "error-outline" },
};

// Nobody answers a dialog this fast: Android refused without showing it.
const NO_DIALOG_MS = 500;

function MissingNotices() {
  const { data, requestPermission } = useNotificationPermission();
  const [failed, setFailed] = useState(false);
  if (!data || data.status === "granted") return null;

  const allow = async () => {
    setFailed(false);
    try {
      if (data.canAskAgain) {
        const start = Date.now();
        const { status } = await requestPermission.mutateAsync();
        if (status === "granted" || Date.now() - start >= NO_DIALOG_MS) return;
      }
      await Linking.openSettings();
    } catch {
      setFailed(true);
    }
  };

  return <>
    <Typography.BodyMedium styles={styles.warning}>
      Las alertas aparecerán en Por revisar, pero no recibirás avisos.
    </Typography.BodyMedium>
    <AppButton title="Permitir avisos" variant="secondary" onPress={() => void allow()} />
    {failed ? (
      <Typography.BodyMedium accessibilityRole="alert">
        No pudimos abrir Ajustes. Abre los ajustes de tu dispositivo y busca Easy Expenses.
      </Typography.BodyMedium>
    ) : null}
  </>;
}

function ChannelCard({ channel, unsupportedSpace }: { channel: BankAlertChannel; unsupportedSpace: boolean }) {
  const { title, summary, disclosure } = CHANNEL_COPY[channel];
  const {
    status, error, busy, canActivate, activate, declineActivation, clearError, openAccessSettings, deactivate,
  } = useDetectionChannel(channel);
  const [disclosing, setDisclosing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const sheetVisible = disclosing && canActivate;

  const turnOff = async () => {
    if (await deactivate()) setConfirming(true);
  };
  const openDisclosure = () => {
    clearError();
    setDisclosing(true);
  };
  const closeDisclosure = () => {
    if (declineActivation()) setDisclosing(false);
  };
  const accept = async () => {
    if (await activate()) setDisclosing(false);
  };
  const confirmTurnOff = async () => {
    await deactivate({ confirmed: true });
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
            onValueChange={(value) => { if (value) openDisclosure(); else void turnOff(); }} />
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
      {unsupportedSpace && status !== "loading" ? (
        <Typography.BodyMedium>
          {status === "on"
            ? "Sigue activa y guarda las alertas en tu espacio Personal."
            : "La detección solo funciona en el espacio Personal en pesos colombianos (COP). No puedes activarla desde el espacio actual."}
        </Typography.BodyMedium>
      ) : null}
      {status === "on" || status === "missingAccess" ? <MissingNotices /> : null}
      {sheetVisible ? null : errorText}

      {sheetVisible ? (
        <BottomSheet visible title="Detecta tus movimientos" onClose={closeDisclosure}>
          <ScrollView contentContainerStyle={styles.sheet}>
            {disclosure.map((paragraph) => <Typography.BodyMedium key={paragraph}>{paragraph}</Typography.BodyMedium>)}
            {errorText}
            <AppButton title="Activar" loading={busy} onPress={() => void accept()} />
            <AppButton title="Ahora no" variant="secondary" onPress={closeDisclosure} />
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
  const { user } = useAuth();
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
          {channels.includes("sms")
            ? "Cuando la activas, Easy Expenses detecta movimientos en las notificaciones de Nu y Nequi y en los SMS de tu banco, y los deja en Por revisar. Tú decides cuáles registrar."
            : "Cuando la activas, Easy Expenses detecta movimientos de Nu y Nequi y los deja en Por revisar. Tú decides cuáles registrar."}
        </Typography.BodyMedium>
        {/* The uid in the key: another account starts with no open disclosure, error or answer in flight. */}
        {channels.map((channel) => (
          <ChannelCard key={`${user?.uid}:${channel}`} channel={channel} unsupportedSpace={unsupportedSpace} />
        ))}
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
