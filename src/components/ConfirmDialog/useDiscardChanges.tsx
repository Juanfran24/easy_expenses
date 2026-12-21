import React, { useEffect, useRef, useState } from "react";
import { Keyboard } from "react-native";
import { usePreventRemove, type NavigationAction } from "@react-navigation/native";
import { ConfirmDialog } from "./index";

export function useDiscardConfirmation(dirty: boolean) {
  const pending = useRef<(() => void) | null>(null);
  const [visible, setVisible] = useState(false);
  const close = () => {
    pending.current = null;
    setVisible(false);
  };
  const request = (leave: () => void) => {
    if (!dirty) {
      leave();
      return;
    }
    if (pending.current) return;
    Keyboard.dismiss();
    pending.current = leave;
    setVisible(true);
  };
  const dialog = visible ? (
    <ConfirmDialog
      visible
      title="Descartar cambios"
      message="Tienes cambios sin guardar. ¿Quieres salir sin guardarlos?"
      confirmLabel="Descartar"
      onCancel={close}
      onConfirm={() => {
        const leave = pending.current;
        close();
        leave?.();
      }}
    />
  ) : null;
  return { request, dialog };
}

type Dispatcher = { dispatch: (action: NavigationAction) => void };

// Also asks when navigation started elsewhere (a tapped notification) would
// remove the screen, even from under an open sheet.
export function useDiscardOnLeave(navigation: Dispatcher, dirty: boolean) {
  const confirmation = useDiscardConfirmation(dirty);
  usePreventRemove(dirty, ({ data }) => {
    confirmation.request(() => navigation.dispatch(data.action));
  });
  return confirmation;
}

export function useDiscardChanges(
  navigation: Dispatcher,
  values: readonly unknown[],
  enabled = true,
) {
  const snapshot = JSON.stringify(values);
  const [baseline, setBaseline] = useState(snapshot);
  const [savedExit, setSavedExit] = useState<(() => void) | null>(null);
  const dirty = enabled && savedExit === null && snapshot !== baseline;
  const confirmation = useDiscardOnLeave(navigation, dirty);

  useEffect(() => {
    if (!savedExit) return;
    setSavedExit(null);
    savedExit();
  }, [savedExit]);

  return {
    ...confirmation,
    markSaved: (savedValues = values) => setBaseline(JSON.stringify(savedValues)),
    leaveAfterSave: (leave: () => void) => {
      setBaseline(snapshot);
      setSavedExit(() => leave);
    },
  };
}
