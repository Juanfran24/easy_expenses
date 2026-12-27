import React from "react";
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { create } from "zustand";

import { color } from "../../shared/theme/colors";
import { darkTheme } from "../../shared/theme/semantic";
import { AppButton } from "../AppButton";
import Typography from "../Typography";

export interface DialogAction {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
}

interface DialogRequest {
  title: string;
  message?: string;
  actions: DialogAction[];
}

const useDialogQueue = create<{ queue: DialogRequest[] }>(() => ({ queue: [] }));

// Replaces React Native's `Alert`, which draws a system window that ignores the
// app's theme. It lives above navigation, so it stays when its screen closes.
export const AppDialog = {
  alert: (title: string, message?: string, actions?: DialogAction[]) => {
    Keyboard.dismiss();
    const request = { title, message, actions: actions?.length ? actions : [{ text: "Entendido" }] };
    useDialogQueue.setState(({ queue }) => ({ queue: [...queue, request] }));
  },
};

export const AppDialogHost = () => {
  const current = useDialogQueue(({ queue }) => queue[0]);
  const { fontScale } = useWindowDimensions();
  if (!current) return null;

  const cancel = current.actions.find((action) => action.style === "cancel");
  const choices = current.actions.filter((action) => action !== cancel);
  // Closes first: an action may open the next dialog.
  const run = (action?: DialogAction) => {
    useDialogQueue.setState(({ queue }) => ({ queue: queue.filter((request) => request !== current) }));
    action?.onPress?.();
  };
  // A choice is never taken for the user: leaving needs a cancel or a plain notice.
  const dismiss = cancel ? () => run(cancel) : choices.length === 1 ? () => run(choices[0]) : undefined;
  const sideBySide = !!cancel && choices.length === 1 && fontScale <= 1.3 && choices[0].text.length <= 14;

  // Equal choices share one quiet look, so none is pushed; cancel steps back.
  const equalChoices = choices.length > 1;
  const cancelButton = cancel
    ? <View key="cancel" style={sideBySide ? styles.half : equalChoices && styles.centered}><AppButton variant={equalChoices ? "text" : "secondary"} borderless={equalChoices} title={cancel.text} onPress={() => run(cancel)} /></View>
    : null;
  const choiceButtons = choices.map((action) => (
    <View key={action.text} style={sideBySide && styles.half}>
      <AppButton variant={action.style === "destructive" ? "destructive" : equalChoices ? "secondary" : "primary"} title={action.text} onPress={() => run(action)} />
    </View>
  ));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessible={false} importantForAccessibility="no" />
        <View style={styles.card} accessibilityViewIsModal>
          <ScrollView style={styles.copy} contentContainerStyle={styles.copyContent}>
            <Typography.H6.SemiBold accessibilityRole="header">{current.title}</Typography.H6.SemiBold>
            {current.message ? <Typography.BodyLarge styles={styles.message}>{current.message}</Typography.BodyLarge> : null}
          </ScrollView>
          {/* In a row the main action goes last, by the thumb; stacked, it goes first. */}
          <View style={[styles.actions, sideBySide && styles.row]}>
            {sideBySide ? [cancelButton, ...choiceButtons] : [...choiceButtons, cancelButton]}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 48, backgroundColor: darkTheme.colors.overlay },
  card: { maxHeight: "100%", padding: 20, borderRadius: 12, borderWidth: 1, borderColor: color.borderSubtle, backgroundColor: color.surface },
  copy: { flexGrow: 0, flexShrink: 1 },
  copyContent: { gap: 8 },
  message: { color: color.textSecondary },
  actions: { gap: 12, marginTop: 20 },
  row: { flexDirection: "row" },
  half: { flex: 1 },
  centered: { alignSelf: "center" },
});
