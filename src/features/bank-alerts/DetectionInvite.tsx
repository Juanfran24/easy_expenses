import { APP_NAME } from "@/src/config/brand";
import React, { useCallback, useState } from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { Navigation } from "@/src/utils";
import { installedPushSources, isChannelAvailable, isChannelEnabled } from "../../../modules/bank-alerts";
import { CHANNELS } from "./detection/access";
import { BANKS } from "./detection/banks";
import { isAwaitingExpired, readDetection } from "./detection/settings";
import { isDraftSettled, subscribeDetectedDrafts } from "./drafts/draftEvents";
import { readDetectedDrafts } from "./drafts/draftStore";
import { dismissInvite, isInviteDismissed } from "./inviteDismissal";
import { usePersonalAlertScope } from "./useDetectedDrafts";

type Scope = { uid: string; spaceId: string };

// Only looks: it never starts, completes or stops a channel. Throws if anything
// cannot be read.
async function canInvite({ uid, spaceId }: Scope): Promise<boolean> {
  if (!isChannelAvailable("push") || CHANNELS.some(isChannelEnabled)) return false;
  const installed = installedPushSources();
  if (!BANKS.some(({ packageName }) => installed.includes(packageName))) return false;
  if (await isInviteDismissed(uid)) return false;
  const detection = await readDetection();
  // Accepted counts even without its Android access: that is solved in its own screen.
  // An activation left halfway stops counting once it can no longer be completed.
  if (detection?.uid === uid && CHANNELS.some((channel) => {
    const waiting = detection.awaitingAccess?.[channel];
    return detection.channels[channel] || (waiting && !isAwaitingExpired(waiting.since));
  })) return false;
  const drafts = await readDetectedDrafts(uid, spaceId);
  return drafts.every(({ id }) => isDraftSettled(id));
}

/**
 * Movimientos card that invites to turn on the detection: Android, Personal/COP
 * only. A request to open the tray (`traySpaceId`) hides it, and so does `hidden`,
 * which keeps what it knows: it comes back at once.
 */
export function DetectionInvite({ traySpaceId, hidden = false }: { traySpaceId?: string; hidden?: boolean }) {
  const scope = usePersonalAlertScope();
  if (Platform.OS !== "android" || !scope) return null;
  // Keyed by scope so nothing known about one account or space reaches another.
  return <Invite key={`${scope.uid}:${scope.spaceId}`} {...scope} hidden={hidden || !!traySpaceId} />;
}

function Invite({ uid, spaceId, hidden }: Scope & { hidden: boolean }) {
  const navigation = Navigation();
  const [available, setAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // The state changes in another screen and in Android Settings. The last answer
  // stays while checking again, so the card does not flicker.
  useFocusEffect(useCallback(() => {
    let turn = 0;
    const check = async () => {
      const current = ++turn;
      const next = await canInvite({ uid, spaceId }).catch(() => false);
      if (current === turn) setAvailable(next);
    };
    void check();
    const unsubscribe = subscribeDetectedDrafts(() => void check());
    const appState = AppState.addEventListener("change", (state) => { if (state === "active") void check(); });
    return () => {
      turn = -1;
      unsubscribe();
      appState.remove();
    };
  }, [uid, spaceId]));

  if (!available || dismissed || hidden) return null;

  const activate = () => {
    // Until the check on the way back: it may be on by then.
    setAvailable(false);
    navigation.navigate("BankAlertDetection", { openDisclosure: true });
  };
  const dismiss = () => {
    setDismissed(true);
    // Not stored: it comes back after a restart, and can be dismissed again.
    void dismissInvite(uid).catch(() => undefined);
  };

  return (
    <View style={styles.card}>
      <Typography.LabelLarge accessibilityRole="header">Detecta tus movimientos automáticamente</Typography.LabelLarge>
      <Typography.BodyMedium styles={styles.text}>
        {`${APP_NAME} puede leer las notificaciones de tu banco y dejar los movimientos en «Por revisar».`}
      </Typography.BodyMedium>
      <View style={styles.actions}>
        <AppButton title="Activar" onPress={activate} />
        <AppButton title="Ahora no" variant="secondary" onPress={dismiss} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing[8],
    padding: spacing[16],
    borderRadius: radius.surface,
    backgroundColor: color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  text: { color: color.textSecondary },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing[8], paddingTop: spacing[4] },
});
