import React, { useEffect, useState } from "react";
import { formatDay, formatDayTime } from "@/src/utils/dateFormat";
import { ScrollView, StyleSheet, View } from "react-native";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import Typography from "@/src/components/Typography";
import { formatMoney } from "@/src/domain/money";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { BankAlertReview } from "./BankAlertReview";
import { getDetectedDraft, type DetectedDraft } from "./drafts/draftStore";
import { isDraftSettled, settleDetectedDraft, subscribeDetectedDrafts } from "./drafts/draftEvents";

export const UNAVAILABLE_ALERT = "Esta alerta ya no está disponible";
const OPEN_FAILED = "No pudimos abrir esta alerta. Inténtalo de nuevo.";

type PendingAlertsSheetProps = {
  uid: string;
  spaceId: string;
  drafts: DetectedDraft[];
  onClose: () => void;
  onChanged: () => void;
};

const civilDateLabel = ({ civilDate, civilTime }: DetectedDraft["draft"]) => {
  // Civil date from the bank's text: it has no zone, so it is read and written in UTC.
  const moment = new Date(`${civilDate}T${civilTime ?? "12:00"}:00Z`);
  return civilTime ? formatDayTime(moment, "UTC") : formatDay(moment, "UTC");
};

const amountLabel = ({ amountMinor }: DetectedDraft["draft"]) =>
  amountMinor !== undefined ? formatMoney(amountMinor, "COP") : undefined;

const UNKNOWN_AMOUNT = "Monto por confirmar";
const UNKNOWN_MERCHANT = "Comercio sin identificar";

/** Tells apart the buttons of each alert for a screen reader. */
const alertName = ({ draft }: DetectedDraft) =>
  [amountLabel(draft) ?? UNKNOWN_AMOUNT, draft.merchant ?? UNKNOWN_MERCHANT, civilDateLabel(draft)].join(", ");

const discardMessage = ({ draft }: DetectedDraft) => {
  const amount = amountLabel(draft);
  return `Se quitará la alerta${amount ? ` de ${amount}` : ""} del ${civilDateLabel(draft)} y no se registrará ningún movimiento. No podrás recuperarla.`;
};

// Lists the detected drafts of the current Personal space. Reviewing swaps the
// list for «Revisar movimiento» so two modal sheets never stack.
export function PendingAlertsSheet({ uid, spaceId, drafts, onClose, onChanged }: PendingAlertsSheetProps) {
  const [reviewing, setReviewing] = useState<DetectedDraft>();
  const [discarding, setDiscarding] = useState<DetectedDraft>();
  const [busyId, setBusyId] = useState<string>();
  const [notice, setNotice] = useState("");

  // Another view (the notification) may save the same draft: close this copy.
  useEffect(() => subscribeDetectedDrafts(() => {
    setReviewing((current) => current && isDraftSettled(current.id) ? undefined : current);
  }), []);

  const review = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setNotice("");
    try {
      const detected = isDraftSettled(id) ? null : await getDetectedDraft(id, uid, spaceId);
      if (detected) {
        setReviewing(detected);
      } else {
        setNotice(UNAVAILABLE_ALERT);
        onChanged();
      }
    } catch {
      setNotice(OPEN_FAILED);
    } finally {
      setBusyId(undefined);
    }
  };

  const discard = async (detected: DetectedDraft) => {
    if (busyId) return;
    setBusyId(detected.id);
    await settleDetectedDraft(detected);
    setBusyId(undefined);
    setDiscarding(undefined);
    onChanged();
  };

  if (reviewing) {
    return <BankAlertReview key={reviewing.id} draft={reviewing.draft} attemptId={reviewing.id}
      onClose={() => setReviewing(undefined)}
      onSaved={() => {
        setReviewing(undefined);
        void settleDetectedDraft(reviewing).then(onChanged);
      }} />;
  }

  return (
    <BottomSheet visible title="Por revisar" onClose={onClose} overlay={discarding ? (
      <ConfirmDialog visible title="Descartar alerta" message={discardMessage(discarding)}
        confirmLabel="Sí, descartar" cancelLabel="Conservar" loading={busyId === discarding.id}
        onCancel={() => setDiscarding(undefined)} onConfirm={() => void discard(discarding)} />
    ) : null}>
      <ScrollView contentContainerStyle={styles.list}>
        <Typography.BodyMedium styles={styles.secondary}>
          Movimientos detectados en tus alertas bancarias. Revísalos para registrarlos en Personal.
        </Typography.BodyMedium>
        {notice ? <Typography.BodyMedium accessibilityRole="alert">{notice}</Typography.BodyMedium> : null}
        {drafts.length === 0 ? <Typography.BodyMedium>No hay alertas por revisar.</Typography.BodyMedium> : null}
        {drafts.map((entry) => (
          <View key={entry.id} style={styles.row}>
            <View style={styles.summary}>
              <Typography.TitleSmall>
                {amountLabel(entry.draft) ?? UNKNOWN_AMOUNT}
              </Typography.TitleSmall>
              <Typography.BodyMedium styles={styles.secondary}>{civilDateLabel(entry.draft)}</Typography.BodyMedium>
              <Typography.BodyMedium>{entry.draft.merchant ?? UNKNOWN_MERCHANT}</Typography.BodyMedium>
            </View>
            <View style={styles.actions}>
              <View style={styles.action}>
                <AppButton title="Revisar" accessibilityLabel={`Revisar: ${alertName(entry)}`} loading={busyId === entry.id} disabled={!!busyId}
                  onPress={() => void review(entry.id)} />
              </View>
              <View style={styles.action}>
                <AppButton title="Descartar" accessibilityLabel={`Descartar: ${alertName(entry)}`} variant="secondary" disabled={!!busyId}
                  onPress={() => setDiscarding(entry)} />
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing[20], gap: spacing[12] },
  row: {
    gap: spacing[12],
    padding: spacing[16],
    borderRadius: radius.surface,
    backgroundColor: color.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  summary: { gap: spacing[4] },
  actions: { flexDirection: "row", gap: spacing[8] },
  action: { flex: 1 },
  secondary: { color: color.textSecondary },
});
