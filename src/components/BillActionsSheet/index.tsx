import React, { useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { ArchivedBillReferenceError } from "@/src/data/firebase/repositories/billPaymentsRepository";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import {
  deriveBillOccurrenceEffectiveStatus,
  nextPendingAfter,
  summarizeStopRepeating,
  useSkipBillOccurrence,
  useStopRepeatingBill,
} from "@/src/features/bills";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { Bill, RecurrenceRule } from "@/src/models/Bill";
import type { BillOccurrence } from "@/src/models/BillOccurrence";
import { darkTheme } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import { periodKeyInTimeZone } from "@/src/utils";
import { formatDay, monthName } from "@/src/utils/dateFormat";
import { AppButton } from "../AppButton";
import { AppDialog } from "../AppDialog";
import { BottomSheet } from "../BottomSheet";
import Typography from "../Typography";
import { askSkipPayment, askStopRepeating } from "./dialogs";

const { colors } = darkTheme;

interface BillActionsSheetProps {
  bill: Bill;
  /** A pending payment of `bill`: there is nothing to do here with a paid or skipped one. */
  occurrence: BillOccurrence;
  occurrences: BillOccurrence[];
  accountName?: string;
  categoryName?: string;
  canWrite: boolean;
  /** Rejects when the payment was not saved; the sheet tells the person. */
  onMarkPaid: () => Promise<unknown>;
  onEdit: () => void;
  onClose: () => void;
}

type Action = "pay" | "skip" | "stop";

const frequencyUnits: Record<RecurrenceRule["frequency"], [one: string, many: string]> = {
  weekly: ["semana", "semanas"],
  monthly: ["mes", "meses"],
  yearly: ["año", "años"],
};
const describeFrequency = ({ frequency, interval }: RecurrenceRule) => {
  const [one, many] = frequencyUnits[frequency];
  return interval > 1 ? `Cada ${interval} ${many}` : `Cada ${one}`;
};

/** «5 de enero». Like the rest of the app, it adds the year only when it is not the current one. */
const longDay = (date: Date, timezone: string) => {
  const [day, , year] = formatDay(date, timezone).split(" ");
  const suffix = formatDay(new Date(), timezone).endsWith(year) ? "" : ` de ${year}`;
  return `${day} de ${monthName(periodKeyInTimeZone(date, timezone))}${suffix}`;
};

const describeDue = ({ occurrence, timezone, future }: { occurrence: BillOccurrence; timezone: string; future: string }) => {
  const status = deriveBillOccurrenceEffectiveStatus(occurrence, timezone);
  if (status === "due") return { status, text: "vence hoy" };
  return { status, text: `${status === "overdue" ? "venció" : future} el ${longDay(occurrence.dueAt, timezone)}` };
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// The server explains these in Spanish; the rest of the codes carry an English message.
const explainedCodes = ["invalid-argument", "failed-precondition", "already-exists", "permission-denied"]
  .map((code) => `functions/${code}`);
const failureMessage = (error: unknown) => {
  const explained = error instanceof ArchivedBillReferenceError || error instanceof UnconfirmedWriteError
    || (error instanceof Error && "code" in error && explainedCodes.includes(String(error.code)));
  return explained ? error.message : "Sigue como estaba. Revisa tu conexión e inténtalo de nuevo.";
};

/** What can be done with one pending payment. Render it only while it is open. */
export function BillActionsSheet({
  bill, occurrence, occurrences, accountName, categoryName, canWrite, onMarkPaid, onEdit, onClose,
}: BillActionsSheetProps) {
  const money = useMoneyFormat();
  const skip = useSkipBillOccurrence();
  const stop = useStopRepeatingBill();
  const [busy, setBusy] = useState<Action>();
  const [asking, setAsking] = useState(false);
  const showDialog = useRef<(() => void) | undefined>(undefined);
  // A dialog outlives this sheet: its answer must see the current permission. Null once unmounted.
  const live = useRef<{ canWrite: boolean } | null>(null);
  useLayoutEffect(() => {
    live.current = { canWrite };
    return () => { live.current = null; };
  }, [canWrite]);

  const { timezone } = bill;
  const due = describeDue({ occurrence, timezone, future: "vence" });
  const dueLook = due.status === "overdue"
    ? { color: colors.dangerText, icon: "error-outline" as const }
    : due.status === "due" ? { color: colors.warning, icon: "today" as const } : { color: colors.textPrimary, icon: undefined };
  const details = [bill.recurrence && describeFrequency(bill.recurrence), accountName, categoryName].filter(Boolean).join(" · ");
  const next = nextPendingAfter(occurrence, occurrences);
  const nextDue = next ? describeDue({ occurrence: next, timezone, future: "será" }).text : undefined;

  // One window at a time: iOS cannot show a dialog until the sheet has finished closing.
  const openDialog = (show: () => void) => {
    setAsking(true);
    if (Platform.OS === "ios") showDialog.current = show;
    else show();
  };
  const handleSheetDismissed = () => {
    const show = showDialog.current;
    showDialog.current = undefined;
    show?.();
  };
  const backToSheet = () => setAsking(false);

  const run = async (action: Action, save: () => Promise<unknown>, failureTitle: string) => {
    backToSheet();
    if (!live.current?.canWrite) return;
    setBusy(action);
    try {
      await save();
    } catch (error) {
      if (!live.current) return;
      setBusy(undefined);
      openDialog(() => AppDialog.alert(
        error instanceof UnconfirmedWriteError ? "Cambio sin confirmar" : failureTitle,
        failureMessage(error),
        [{ text: "Entendido", onPress: backToSheet }],
      ));
      return;
    }
    if (live.current) onClose();
  };

  const requestSkip = () => openDialog(() => askSkipPayment({
    next: nextDue && `El siguiente de ${bill.name} ${nextDue}`,
    onConfirm: () => void run("skip", () => skip.mutateAsync({ bill, occurrence }), "No se pudo omitir el pago"),
    onCancel: backToSheet,
  }));

  const requestStop = () => {
    const summary = summarizeStopRepeating(bill, occurrences, new Date(), timezone);
    openDialog(() => askStopRepeating({
      billName: bill.name,
      dueCount: summary.due.length,
      dueTotal: money(summary.dueTotalMinor, bill.currency),
      onConfirm: (choice) => void run("stop", () => stop.mutateAsync({ bill, due: choice }), "No se pudo dejar de repetir"),
      onCancel: backToSheet,
    }));
  };

  return (
    <BottomSheet visible={!asking} title={bill.name} onClose={onClose} onDismiss={handleSheetDismissed} dismissible={!busy}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View>
          <Typography.Display>{money(occurrence.amountMinor, bill.currency)}</Typography.Display>
          <View style={styles.due}>
            {dueLook.icon ? <MaterialIcons name={dueLook.icon} size={18} color={dueLook.color} importantForAccessibility="no" /> : null}
            <Typography.BodyMedium styles={[styles.dueText, { color: dueLook.color }]}>{capitalize(due.text)}</Typography.BodyMedium>
          </View>
          {details ? <Typography.Caption styles={styles.muted}>{details}</Typography.Caption> : null}
        </View>
        {canWrite ? (
          <>
            <AppButton
              title={busy === "pay" ? "Marcando..." : "Marcar pagado"}
              accessibilityLabel="Marcar pagado"
              loading={busy === "pay"}
              disabled={!!busy}
              onPress={() => void run("pay", onMarkPaid, "No se pudo marcar como pagado")}
            />
            <View>
              <ActionRow icon="edit" title="Editar" hint="Monto, fecha, cuenta o recordatorios" disabled={!!busy}
                onPress={() => { onClose(); onEdit(); }} />
              <ActionRow icon="event-busy" title="Omitir este pago" hint={nextDue ? `El siguiente ${nextDue}` : "Saldrá de tus pendientes"}
                separated loading={busy === "skip"} disabled={!!busy} onPress={requestSkip} />
              {bill.recurrence ? (
                <ActionRow icon="sync-disabled" title="Dejar de repetir" hint="No se volverá a programar"
                  separated loading={busy === "stop"} disabled={!!busy} onPress={requestStop} />
              ) : null}
            </View>
          </>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

function ActionRow({ icon, title, hint, separated, loading = false, disabled, onPress }: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  hint: string;
  separated?: boolean;
  loading?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      accessibilityState={{ disabled, busy: loading }}
      style={({ pressed }) => [styles.row, separated && styles.separated, (pressed || (disabled && !loading)) && styles.dimmed]}
    >
      <View style={styles.icon}>
        {loading
          ? <ActivityIndicator size="small" color={colors.brandText} />
          : <MaterialIcons name={icon} size={22} color={colors.brandText} importantForAccessibility="no" />}
      </View>
      <View style={styles.copy}>
        <Typography.LabelLarge>{title}</Typography.LabelLarge>
        <Typography.Caption styles={styles.muted}>{hint}</Typography.Caption>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing[12], paddingHorizontal: spacing[20], paddingBottom: spacing[8] },
  due: { flexDirection: "row", alignItems: "center", gap: spacing[4] },
  dueText: { flexShrink: 1 },
  muted: { color: colors.textMuted },
  row: { flexDirection: "row", alignItems: "center", gap: spacing[12], minHeight: 64, paddingVertical: spacing[8] },
  separated: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.borderDefault },
  icon: { width: 24, alignItems: "center" },
  copy: { flex: 1 },
  dimmed: { opacity: 0.5 },
});
