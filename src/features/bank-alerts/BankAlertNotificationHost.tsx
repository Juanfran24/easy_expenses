import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import * as Notifications from "expo-notifications";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useActiveSpace } from "@/src/features/spaces";
import { spacing } from "@/src/shared/theme/spacing";
import { BankAlertReview } from "./BankAlertReview";
import type { DetectedDraft } from "./drafts/draftStore";
import { isDraftSettled, settleDetectedDraft, subscribeDetectedDrafts } from "./drafts/draftEvents";
import { bankAlertDraftIdOf, openDraftFromNotification } from "./notification";
import { UNAVAILABLE_ALERT } from "./PendingAlertsSheet";

type Shown = { kind: "review"; detected: DetectedDraft } | { kind: "unavailable" };

// Responses already taken in this JS process, so a remount or a duplicate
// delivery (listener plus last response) never handles the same tap twice.
const takenResponses = new Set<string>();
// A taken tap waiting for the session; survives a remount of the host.
let queuedResponse: Notifications.NotificationResponse | undefined;
const responseKey = ({ notification }: Notifications.NotificationResponse) =>
  `${notification.request.identifier}:${notification.date}`;

// Opens «Revisar movimiento» when a bank-alert notice is tapped, warm or cold.
// Only responses with data.bankAlertDraftId are taken; others (bill reminders)
// keep their default behavior.
export function BankAlertNotificationHost({ introVisible }: { introVisible: boolean }) {
  if (Platform.OS !== "android") return null;
  return <Host introVisible={introVisible} />;
}

function Host({ introVisible }: { introVisible: boolean }) {
  const { user, workspaceStatus } = useAuth();
  const { activeSpace, isLoading, error } = useActiveSpace();
  const [pending, setPendingState] = useState(queuedResponse);
  const setPending = useCallback((response: Notifications.NotificationResponse | undefined) => {
    queuedResponse = response;
    setPendingState(response);
  }, []);
  const [shown, setShown] = useState<Shown>();
  const resolving = useRef(false);

  useLayoutEffect(() => {
    const take = (response: Notifications.NotificationResponse | null) => {
      if (!response || !bankAlertDraftIdOf(response)) return;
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

  // Saved elsewhere (the tray): close this copy of the form.
  useEffect(() => subscribeDetectedDrafts(() => {
    setShown((current) => current?.kind === "review" && isDraftSettled(current.detected.id) ? undefined : current);
  }), []);

  const uid = user?.uid;
  const space = activeSpace?.space;
  const personalId = space?.type === "personal" && space.baseCurrency === "COP" ? space.id : undefined;

  useEffect(() => {
    if (!pending || introVisible || resolving.current) return;
    const pendingId = bankAlertDraftIdOf(pending);
    if (shown?.kind === "review" && shown.detected.id === pendingId) {
      setPending(undefined);
      return;
    }
    // Wait for whatever is on screen to close before showing the next tap.
    if (shown) return;
    let decision: "wait" | "unavailable" | "open";
    if (!uid) decision = "unavailable";
    else if (workspaceStatus === "loading") decision = "wait";
    else if (workspaceStatus !== "ready") decision = "unavailable";
    else if (space) decision = personalId ? "open" : "unavailable";
    else if (error || !isLoading) decision = "unavailable";
    else decision = "wait";
    if (decision === "wait") return;

    setPending(undefined);
    if (decision === "unavailable") {
      setShown({ kind: "unavailable" });
      return;
    }
    resolving.current = true;
    openDraftFromNotification(pending, uid, personalId)
      .catch(() => null)
      .then((detected) => {
        resolving.current = false;
        setShown(detected ? { kind: "review", detected } : { kind: "unavailable" });
      });
  }, [pending, introVisible, shown, uid, workspaceStatus, space, personalId, error, isLoading, setPending]);

  if (!shown || introVisible) return null;
  if (shown.kind === "unavailable") {
    return (
      <BottomSheet visible title={UNAVAILABLE_ALERT} onClose={() => setShown(undefined)}>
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
      void settleDetectedDraft(detected.id);
    }} />;
}

const styles = StyleSheet.create({
  body: { padding: spacing[20] },
});
