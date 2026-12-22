import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import { useActiveSpace } from "@/src/features/spaces";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { ImportAlertSheet } from "./ImportAlertSheet";
import { PendingAlertsSheet } from "./PendingAlertsSheet";
import { saveDetectedDraft } from "./drafts/draftStore";
import { detectedDraftsChanged } from "./drafts/draftEvents";
import { notifyPendingDrafts } from "./notification";
import { readBankAlertDraft } from "./parseBankAlert";
import { useDetectedDrafts, usePersonalAlertScope } from "./useDetectedDrafts";

// Read inline so Expo can embed the EXPO_PUBLIC_ value at build time.
const isBankAlertQA = () => process.env.EXPO_PUBLIC_BANK_ALERT_QA === "true";
const QA_ALERT = "Compraste $4.000,00 en TIENDA QA el 03/12/2026 a las 10:15";

// Movimientos entry for bank alerts: Android, Personal/COP only.
// `traySpaceId` asks to open the tray of that space (the notice was tapped).
export function PendingAlertsEntry({ traySpaceId, onTrayHandled }: {
  traySpaceId?: string;
  onTrayHandled?: () => void;
}) {
  const scope = usePersonalAlertScope();
  const { activeSpace } = useActiveSpace();
  const openTray = !!traySpaceId && traySpaceId === scope?.spaceId;
  // Drop a request for another space, or it would open the tray much later.
  // While the active space is still loading, wait.
  const stale = !!traySpaceId && !!activeSpace && activeSpace.space.id !== traySpaceId;
  useEffect(() => {
    if (stale) onTrayHandled?.();
  }, [stale, onTrayHandled]);
  if (Platform.OS !== "android" || !scope) return null;
  // Keyed by scope so an open sheet never survives a user or space change.
  return <Entry key={`${scope.uid}:${scope.spaceId}`} {...scope} openTray={openTray} onTrayHandled={onTrayHandled} />;
}

function Entry({ uid, spaceId, openTray, onTrayHandled }: {
  uid: string;
  spaceId: string;
  openTray: boolean;
  onTrayHandled?: () => void;
}) {
  const { drafts, ready, refresh } = useDetectedDrafts();
  const [open, setOpen] = useState<"pending" | "import">();
  const [simulating, setSimulating] = useState(false);
  const label = `Por revisar (${drafts.length})`;

  // Waits for the first load so the sheet does not flash as empty, and never
  // replaces an open one: it may hold a review in progress.
  useEffect(() => {
    if (!openTray || !ready) return;
    setOpen((current) => current ?? "pending");
    onTrayHandled?.();
  }, [openTray, ready, onTrayHandled]);

  const simulate = async () => {
    setSimulating(true);
    try {
      const draft = readBankAlertDraft(QA_ALERT);
      const saved = draft && await saveDetectedDraft({ uid, spaceId, draft });
      if (saved) await notifyPendingDrafts(uid, spaceId, saved);
    } catch {
      // QA only: a failed save or notice leaves the tray as it was.
    } finally {
      detectedDraftsChanged();
      setSimulating(false);
    }
  };

  const qa = isBankAlertQA();
  // Nothing to show: keep the Movimientos header unchanged.
  if (drafts.length === 0 && !qa && !open) return null;

  return (
    <View style={[styles.container, drafts.length > 0 || qa ? styles.spaced : null]}>
      {drafts.length > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setOpen("pending")}
          style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}>
          <MaterialIcons name="notifications-active" size={20} color={color.brand} />
          <Typography.LabelLarge styles={styles.rowLabel}>{label}</Typography.LabelLarge>
          <MaterialIcons name="chevron-right" size={20} color={color.textSecondary} />
        </Pressable>
      ) : null}
      {/* QA-only tools: real users get drafts from automatic detection. */}
      {qa ? (
        <View style={styles.actions}>
          <AppButton title="Importar alerta" variant="text" onPress={() => setOpen("import")} />
          <AppButton title="Simular alerta detectada" variant="text" loading={simulating} onPress={() => void simulate()} />
        </View>
      ) : null}
      {open === "pending" ? (
        <PendingAlertsSheet uid={uid} spaceId={spaceId} drafts={drafts}
          onClose={() => setOpen(undefined)} onChanged={refresh} />
      ) : null}
      {open === "import" ? <ImportAlertSheet onClose={() => setOpen(undefined)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing[8] },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
    minHeight: 48,
    paddingHorizontal: spacing[16],
    borderRadius: radius.surface,
    backgroundColor: color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  rowLabel: { flex: 1, color: color.textPrimary },
  pressed: { opacity: 0.72 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing[8] },
  spaced: { paddingBottom: spacing[12] },
});
