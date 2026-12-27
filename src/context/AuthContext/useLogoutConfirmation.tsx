import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { readDetection } from "@/src/features/bank-alerts/detection/settings";
import { readPendingDraftIds } from "@/src/features/bank-alerts/drafts/draftStore";
import { isDraftSettled } from "@/src/features/bank-alerts/drafts/settledDrafts";
import { useAuth } from "./useAuth";

const KEPT_MESSAGE = "Tus datos guardados no se eliminarán. ¿Quieres salir de tu cuenta?";
const LOST_MESSAGE = "Tus movimientos registrados no se eliminarán. En este teléfono se borrarán las alertas pendientes en Por revisar y se apagará la detección de movimientos. ¿Quieres salir de tu cuenta?";

// How long the dialog waits for the local read before it opens with the warning.
const READ_LIMIT_MS = 300;

// Signing out drops the pending alerts and turns detection off on this phone.
async function hasSomethingToLose(uid: string): Promise<boolean> {
  const [detection, draftIds] = await Promise.all([readDetection(), readPendingDraftIds(uid)]);
  return Object.keys(detection?.channels ?? {}).length > 0 || draftIds.some((id) => !isDraftSettled(id));
}

export function useLogoutConfirmation(handleLogout: () => Promise<void>) {
  const [visible, setVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nothingToLose, setNothingToLose] = useState(false);
  const { user, privacyConsent } = useAuth();
  // While the authorization is pending, `user` is empty but the session is open.
  const uid = user?.uid ?? privacyConsent?.user.uid;
  // Set while a request waits for the read; it also identifies that request.
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => {
    clearTimeout(waiting.current);
    waiting.current = undefined;
  }, []);

  // The text is decided before the dialog opens and never changes while it is
  // open. A slow or failing read opens it with the warning.
  const requestLogout = () => {
    if (visible || waiting.current !== undefined) return;
    const open = (nothing: boolean) => {
      setFailed(false);
      setNothingToLose(nothing);
      setVisible(true);
    };
    // Detection and its drafts only exist on Android.
    if (Platform.OS !== "android") return open(true);
    if (!uid) return open(false);
    const settle = (nothing: boolean) => {
      // Too late: already opened, or the screen is gone.
      if (waiting.current !== timer) return;
      clearTimeout(timer);
      waiting.current = undefined;
      open(nothing);
    };
    const timer = setTimeout(() => settle(false), READ_LIMIT_MS);
    waiting.current = timer;
    hasSomethingToLose(uid).then((something) => settle(!something), () => settle(false));
  };

  const logout = async () => {
    setLoggingOut(true);
    try {
      await handleLogout();
      setVisible(false);
    } catch {
      setFailed(true);
    } finally {
      setLoggingOut(false);
    }
  };

  const dialog = (
    <ConfirmDialog
      visible={visible}
      title="Cerrar sesión"
      message={failed
        ? "No se pudo cerrar sesión. Tu sesión sigue abierta. Inténtalo de nuevo."
        : nothingToLose ? KEPT_MESSAGE : LOST_MESSAGE}
      confirmLabel="Salir"
      tone="default"
      loading={loggingOut}
      onConfirm={logout}
      onCancel={() => setVisible(false)}
    />
  );

  return { requestLogout, loggingOut, dialog };
}
