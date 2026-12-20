import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import * as Notifications from "expo-notifications";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useActiveSpace } from "@/src/features/spaces";
import { listDetectedDrafts, type DetectedDraft } from "./drafts/draftStore";
import { isDraftSettled, subscribeDetectedDrafts } from "./drafts/draftEvents";

// The current user's Personal/COP space id, or undefined anywhere else.
export function usePersonalAlertScope(): { uid: string; spaceId: string } | undefined {
  const { user } = useAuth();
  const { activeSpace } = useActiveSpace();
  const space = activeSpace?.space;
  return user && space?.type === "personal" && space.baseCurrency === "COP"
    ? { uid: user.uid, spaceId: space.id }
    : undefined;
}

// Pending drafts of the signed-in user in the active Personal space. Refreshes
// on scope change, when the app returns to the foreground (a headless task may
// have saved one), when a bank-alert notice arrives and when any view settles one.
export function useDetectedDrafts(): { drafts: DetectedDraft[]; refresh(): void } {
  const scope = usePersonalAlertScope();
  const uid = scope?.uid;
  const spaceId = scope?.spaceId;
  const key = uid && spaceId ? `${uid}:${spaceId}` : undefined;
  const [loaded, setLoaded] = useState<{ key: string; drafts: DetectedDraft[] }>();
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const unsubscribe = subscribeDetectedDrafts(refresh);
    const appState = AppState.addEventListener("change", (state) => { if (state === "active") refresh(); });
    const received = Notifications.addNotificationReceivedListener((notification) => {
      if (notification.request.content.data?.bankAlertDraftId) refresh();
    });
    return () => {
      unsubscribe();
      appState.remove();
      received.remove();
    };
  }, [refresh]);

  useEffect(() => {
    if (!uid || !spaceId || !key) return;
    let current = true;
    listDetectedDrafts(uid, spaceId)
      .then((drafts) => { if (current) setLoaded({ key, drafts }); })
      .catch(() => { if (current) setLoaded({ key, drafts: [] }); });
    return () => { current = false; };
  }, [uid, spaceId, key, revision]);

  const drafts = loaded && loaded.key === key ? loaded.drafts.filter(({ id }) => !isDraftSettled(id)) : [];
  return { drafts, refresh };
}
