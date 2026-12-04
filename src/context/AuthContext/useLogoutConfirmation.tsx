import { useState } from "react";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";

export function useLogoutConfirmation(handleLogout: () => Promise<void>) {
  const [visible, setVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [failed, setFailed] = useState(false);

  const requestLogout = () => {
    setFailed(false);
    setVisible(true);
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
        : "Tus datos guardados no se eliminarán. ¿Quieres salir de tu cuenta?"}
      confirmLabel="Salir"
      tone="default"
      loading={loggingOut}
      onConfirm={logout}
      onCancel={() => setVisible(false)}
    />
  );

  return { requestLogout, loggingOut, dialog };
}
