import React, { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";
import * as Notifications from "expo-notifications";
import { CommonActions, NavigationContainerRefContext, type NavigatorScreenParams } from "@react-navigation/native";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useActiveSpace } from "@/src/features/spaces";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";
import { spacing } from "@/src/shared/theme/spacing";
import { BankAlertReview } from "./BankAlertReview";
import { completeActivations, stopChannelsWithoutAccess } from "./detection/access";
import { pruneDetectedDrafts, readPendingDraftIds, type DetectedDraft } from "./drafts/draftStore";
import { isDraftSettled, settleDetectedDraft, subscribeDetectedDrafts } from "./drafts/draftEvents";
import { openDraftFromNotification, tappedBankAlert, type BankAlertTarget } from "./notification";
import { UNAVAILABLE_ALERT } from "./PendingAlertsSheet";

const IN_PERSONAL_ALERT = "Esta alerta está en tu espacio Personal";

type Shown = { kind: "review"; detected: DetectedDraft } | { kind: "message"; title: string };
const UNAVAILABLE: Shown = { kind: "message", title: UNAVAILABLE_ALERT };
const STILL_STORED: Shown = { kind: "message", title: "No pudimos abrir la alerta. Sigue guardada en Por revisar." };

// Responses already taken in this JS process, so a remount or a duplicate
// delivery (listener plus last response) never handles the same tap twice.
const takenResponses = new Set<string>();
// A taken tap waiting for the session; survives a remount of the host.
let queuedResponse: Notifications.NotificationResponse | undefined;
// The first session that saw that tap; it is dropped when the session changes.
let queuedUid: string | undefined;
const responseKey = ({ notification }: Notifications.NotificationResponse) =>
  `${notification.request.identifier}:${notification.date}`;

// Without the spaces there is no Personal id to open a draft with, but its alert
// may still be stored, and then it must not be reported as gone.
async function messageWithoutSpaces(target: BankAlertTarget | null, uid: string): Promise<Shown> {
  const pending = (await readPendingDraftIds(uid)).filter((id) => !isDraftSettled(id));
  const stored = target?.kind === "draft" ? pending.includes(target.id) : pending.length > 0;
  return stored ? STILL_STORED : UNAVAILABLE;
}

// `pop` returns to the existing tabs instead of stacking a second copy. Leaving
// a screen this way goes through its unsaved-changes guard; the request travels
// in the route params, so it is dropped if the person decides to stay.
const openTrayAction = (spaceId: string) => {
  const params: NavigatorScreenParams<BottomTabParamList> = {
    screen: "Movimientos", params: { bankAlertTray: spaceId },
  };
  return CommonActions.navigate("Home", params, { pop: true });
};

// Handles a tap on the bank-alert notice, warm or cold: opens «Revisar
// movimiento» for one draft, or Movimientos with the tray open for several.
// Other responses (bill reminders) keep their default behavior.
export function BankAlertNotificationHost({ introVisible }: { introVisible: boolean }) {
  if (Platform.OS !== "android") return null;
  return <Host introVisible={introVisible} />;
}

function Host({ introVisible }: { introVisible: boolean }) {
  const { user, workspaceStatus } = useAuth();
  const uid = user?.uid;
  const { activeSpace, isLoading, error } = useActiveSpace();
  const navigation = useContext(NavigationContainerRefContext);
  const [navigationRevision, setNavigationRevision] = useState(0);
  const [pending, setPendingState] = useState(queuedResponse);
  const setPending = useCallback((response: Notifications.NotificationResponse | undefined) => {
    queuedResponse = response;
    queuedUid = undefined;
    setPendingState(response);
  }, []);
  const [shown, setShown] = useState<Shown>();
  const resolving = useRef(false);

  useLayoutEffect(() => {
    const take = (response: Notifications.NotificationResponse | null) => {
      if (!response || !tappedBankAlert(response)) return;
      const key = responseKey(response);
      if (takenResponses.has(key)) return;
      takenResponses.add(key);
      Notifications.clearLastNotificationResponse();
      setPending(response);
    };
    take(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(take);
    return () => subscription.remove();
  }, [setPending]);

  // Expired drafts leave the disk on each opening, as the disclosure says. A cold
  // start is covered by AuthProvider; this one covers returning to a live process.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void pruneDetectedDrafts();
    });
    return () => subscription.remove();
  }, []);

  // On any screen: if Android withdrew an access while the app was away, stop that
  // capture now, so what arrives until it is granted again is never read. And if
  // it granted the one an accepted channel was waiting for, start that channel.
  useEffect(() => {
    const check = async () => {
      await stopChannelsWithoutAccess();
      if (uid) await completeActivations(uid);
    };
    // On failure the channel stays off, and its screen shows it that way.
    const run = () => void check().catch(() => undefined);
    run();
    const subscription = AppState.addEventListener("change", (state) => { if (state === "active") run(); });
    return () => subscription.remove();
  }, [uid]);

  // Saved elsewhere (the tray): close this copy of the form.
  useEffect(() => subscribeDetectedDrafts(() => {
    setShown((current) => current?.kind === "review" && isDraftSettled(current.detected.id) ? undefined : current);
  }), []);

  const space = activeSpace?.space;
  const personalId = space?.type === "personal" && space.baseCurrency === "COP" ? space.id : undefined;

  useEffect(() => {
    if (!pending) return;
    if (queuedUid !== undefined && queuedUid !== uid) {
      setPending(undefined);
      return;
    }
    queuedUid = uid;
    if (introVisible || resolving.current) return;
    const target = tappedBankAlert(pending);
    if (shown?.kind === "review" && target?.kind === "draft" && shown.detected.id === target.id) {
      setPending(undefined);
      return;
    }
    // Wait for whatever is on screen to close before showing the next tap.
    if (shown) return;
    let decision: "wait" | "unavailable" | "spacesFailed" | "inPersonal" | "open";
    if (!uid) decision = "unavailable";
    // After an error its screen explains the failure and offers a retry, which
    // may still open this tap.
    else if (workspaceStatus === "loading" || workspaceStatus === "error") decision = "wait";
    else if (workspaceStatus !== "ready") decision = "unavailable";
    else if (space?.type === "household") decision = "inPersonal";
    else if (space) decision = personalId ? "open" : "unavailable";
    else if (error) decision = "spacesFailed";
    else if (!isLoading) decision = "unavailable";
    else decision = "wait";
    if (decision === "wait") return;

    if (decision === "open" && personalId && target?.kind === "tray") {
      // After a cold start the tabs mount later than this host: try again when
      // the navigation state changes.
      if (!navigation?.isReady() || !navigation.getRootState()?.routeNames.includes("Home")) {
        return navigation?.addListener("state", () => setNavigationRevision((value) => value + 1));
      }
      setPending(undefined);
      navigation.dispatch(openTrayAction(personalId));
      return;
    }

    setPending(undefined);
    if (!uid || decision === "unavailable" || decision === "inPersonal") {
      setShown(decision === "inPersonal" ? { kind: "message", title: IN_PERSONAL_ALERT } : UNAVAILABLE);
      return;
    }
    resolving.current = true;
    const resolved: Promise<Shown> = decision === "spacesFailed"
      ? messageWithoutSpaces(target, uid)
      : openDraftFromNotification(pending, uid, personalId)
        .then((detected) => detected ? { kind: "review", detected } : UNAVAILABLE);
    resolved.catch(() => UNAVAILABLE).then((next) => {
      resolving.current = false;
      setShown(next);
    });
  }, [pending, introVisible, shown, uid, workspaceStatus, space, personalId, error, isLoading, setPending,
    navigation, navigationRevision]);

  if (!shown || introVisible) return null;
  if (shown.kind === "message") {
    return (
      <BottomSheet visible title={shown.title} onClose={() => setShown(undefined)}>
        <View style={styles.body}>
          <AppButton title="Entendido" onPress={() => setShown(undefined)} />
        </View>
      </BottomSheet>
    );
  }
  const { detected } = shown;
  return <BankAlertReview key={detected.id} draft={detected.draft} attemptId={detected.id}
    onClose={() => setShown(undefined)}
    onSaved={() => {
      setShown(undefined);
      void settleDetectedDraft(detected);
    }} />;
}

const styles = StyleSheet.create({
  body: { padding: spacing[20] },
});
