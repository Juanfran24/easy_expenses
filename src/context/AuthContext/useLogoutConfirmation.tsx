import { useRef, useState } from "react";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { readDetection } from "@/src/features/bank-alerts/detection/settings";
import { readPendingDraftIds } from "@/src/features/bank-alerts/drafts/draftStore";
import { isDraftSettled } from "@/src/features/bank-alerts/drafts/settledDrafts";
import { useAuth } from "./useAuth";

const KEPT_MESSAGE = "Tus datos guardados no se eliminarán. ¿Quieres salir de tu cuenta?";
const LOST_MESSAGE = "Tus movimientos registrados no se eliminarán. En este teléfono se borrarán las alertas pendientes en Por revisar y se apagará la detección de movimientos. ¿Quieres salir de tu cuenta?";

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
  const uid = useAuth().user?.uid;
  const request = useRef(0);

  // Opens at once with the warning, so a slow or failing read never blocks
  // signing out. The short text shows only once it is known to be true.
  const requestLogout = () => {
    const turn = ++request.current;
    setFailed(false);
    setNothingToLose(false);
    setVisible(true);
    if (!uid) return;
    hasSomethingToLose(uid).then(
      (something) => { if (turn === request.current) setNothingToLose(!something); },
      () => undefined,
    );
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
