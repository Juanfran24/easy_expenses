import React, { useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, Modal, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FirebaseError } from "firebase/app";
import { zonedComponentsToUtc } from "../../../functions/recurrenceCalendar";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import { useDiscardConfirmation } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { DateAndTimeFields } from "@/src/components/DateTimeField/DateAndTimeFields";
import { FinanceFormScaffold } from "@/src/components/FinanceFormScaffold";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import { SelectField } from "@/src/components/SelectField";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import {
  ImportedExpenseValidationError,
  ImportedTransactionAlreadySavedError,
  ImportedTransactionInput,
  listTransactionsPage,
  newImportedExpenseId,
  saveImportedTransaction,
} from "@/src/data/firebase/repositories/transactionsRepository";
import { isSafeAmountMinor } from "@/src/domain/money";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useAccounts } from "@/src/features/accounts";
import { CategoryField } from "@/src/features/categories/CategoryField";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useActiveSpace } from "@/src/features/spaces";
import { useTransactions } from "@/src/features/transactions/hooks/useTransactions";
import { findRecentSuggestion } from "@/src/features/transactions/recentSuggestions";
import { Account, UNASSIGNED_ACCOUNT_ID } from "@/src/models/Account";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { dateKeyInTimeZone } from "@/src/utils";
import type { BankAlertDraft } from "./parseBankAlert";

const movementTypes = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ingreso" },
  { value: "transfer", label: "Transferencia" },
] as const;
type MovementType = (typeof movementTypes)[number]["value"];
const saveLabels = { expense: "Registrar gasto", income: "Registrar ingreso", transfer: "Registrar transferencia" };
// Same limit as the movement form, so both share the cached query.
const RECENT_LOOKBACK = 20;
type Scope = { uid: string; spaceId: string; timezone: string };

const instantInSpace = (date: string, time: string, timezone: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return zonedComponentsToUtc({ year, month: month - 1, day, hour, minute, second: 0, ms: 0 }, timezone);
};

const dayRange = (date: string, timezone: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const midnight = { year, month: month - 1, day, hour: 0, minute: 0, second: 0, ms: 0 };
  return {
    startAt: zonedComponentsToUtc(midnight, timezone),
    endBefore: zonedComponentsToUtc({ ...midnight, day: day + 1 }, timezone),
  };
};

// Retrying the same write cannot fix these, unlike a network failure.
const isPermissionError = (error: unknown) =>
  error instanceof FirebaseError && ["permission-denied", "unauthenticated"].includes(error.code);

const normalizePayee = (text: string) => text.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

type BankAlertReviewProps = {
  draft: BankAlertDraft;
  // Write id for the movement. Pass the detected draft id so reopening the same
  // draft (e.g. after the app died between commit and consume) reuses it and the
  // idempotent write returns the existing movement. Generated per mount if absent.
  attemptId?: string;
  onClose: () => void;
  onSaved: (transactionId: string) => void;
};

// Resolves the signed-in user and the active Personal space. Whenever either
// changes while the sheet is open, it closes without saving.
export function BankAlertReview({ draft, attemptId, onClose, onSaved }: BankAlertReviewProps) {
  const { user } = useAuth();
  const { activeSpace } = useActiveSpace();
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useSpaceCategories();
  const uid = user?.uid;
  const spaceId = activeSpace?.space.id;
  const space = activeSpace?.space;
  const isPersonal = space?.type === "personal" && space.baseCurrency === "COP";
  const scope = useRef<Scope>(undefined);
  if (!scope.current && uid && spaceId && space && isPersonal) {
    scope.current = { uid, spaceId, timezone: space.timezone };
  }
  // Latched: a form opened with no user or outside Personal/COP stays closed, even if the scope becomes valid later.
  const rejected = useRef(false);
  if (!scope.current && (!uid || (activeSpace && !isPersonal))) rejected.current = true;
  const changed = !!scope.current && (uid !== scope.current.uid || spaceId !== scope.current.spaceId);
  const shouldClose = changed || rejected.current;
  useEffect(() => {
    if (shouldClose) onClose();
  }, [shouldClose, onClose]);
  if (!scope.current || shouldClose) return null;
  return <ReviewForm {...scope.current} draft={draft} attemptId={attemptId} accounts={accounts} categories={categories}
    onClose={onClose} onSaved={onSaved} />;
}

function ReviewForm({ draft, attemptId, uid, spaceId, timezone, accounts, categories, onClose, onSaved }: Scope & BankAlertReviewProps & {
  accounts: Account[];
  categories: SpaceCategory[];
}) {
  const selectableAccounts = accounts.filter(
    (account) => !account.archivedAt && account.currency === "COP" && account.id !== UNASSIGNED_ACCOUNT_ID,
  );
  const [type, setType] = useState<MovementType>();
  const selectableCategories = categories.filter((category) => !category.archivedAt && category.type === type);
  const [account, setAccount] = useState("");
  const [destination, setDestination] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState(draft.amountMinor ?? null);
  const [concepts, setConcepts] = useState<Partial<Record<MovementType, string>>>({ expense: draft.merchant });
  const detectedAt = useMemo(
    () => instantInSpace(draft.civilDate, draft.civilTime ?? "12:00", timezone),
    [draft.civilDate, draft.civilTime, timezone],
  );
  const [occurredAt, setOccurredAt] = useState(detectedAt);
  const date = dateKeyInTimeZone(occurredAt, timezone);
  const { data: recentTransactions = [] } = useTransactions(RECENT_LOOKBACK);
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const mounted = useRef(false);
  const saving = useRef(false);
  const attempt = useRef<{ id: string; input: ImportedTransactionInput }>(undefined);
  // Kept when the attempt is released: an earlier try may have been committed, and
  // a new id could then create a second movement.
  const writeId = useRef(attemptId);
  const queryClient = useQueryClient();
  const notifySuccess = useSuccessNotice();
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const range = useMemo(() => dayRange(date, timezone), [date, timezone]);
  const history = useQuery({
    queryKey: ["space", spaceId, "transactions", "bank-alert-day", uid, date, timezone],
    queryFn: () => listTransactionsPage(spaceId, range, 100, undefined, "server"),
    retry: false,
    networkMode: "always",
    refetchOnMount: "always",
  });
  const payee = type ? concepts[type]?.trim() : undefined;
  const normalizedPayee = normalizePayee(payee ?? "");
  const duplicate = !!type && !!account && !!history.data?.items.some((item) => {
    if (item.type !== type || item.status === "void" || item.currency !== "COP" || item.amountMinor !== amount
      || item.occurredAt < range.startAt || item.occurredAt >= range.endBefore) return false;
    if (type === "transfer") return item.sourceAccountId === account && item.destinationAccountId === destination;
    const existingPayee = normalizePayee(item.payee ?? "");
    return item.accountId === account && (!existingPayee || !normalizedPayee || existingPayee === normalizedPayee);
  });
  const historyIncomplete = history.isError || !!history.data?.nextCursor;
  const accountOptions = selectableAccounts.map(({ id, name }) => ({ value: id, label: name }));
  const hasAccount = (id: string) => selectableAccounts.some((option) => option.id === id);
  let input: ImportedTransactionInput | undefined;
  if (type && amount !== null && isSafeAmountMinor(amount) && hasAccount(account)) {
    const base = { currency: "COP" as const, amountMinor: amount, occurredAt, payee: payee || undefined };
    if (type === "transfer") {
      if (destination !== account && hasAccount(destination)) {
        input = { ...base, type, sourceAccountId: account, destinationAccountId: destination };
      }
    } else if (selectableCategories.some(({ id }) => id === category)) {
      input = { ...base, type, accountId: account, categoryId: category };
    }
  }
  const isCurrent = () => mounted.current && useStore.getState().activeSpaceId === spaceId;
  const locked = !!attempt.current;
  const hasEdits = !!type || amount !== (draft.amountMinor ?? null)
    || occurredAt.getTime() !== detectedAt.getTime() || locked;
  const discard = useDiscardConfirmation(hasEdits);
  const requestClose = () => {
    if (!saving.current) discard.request(onClose);
  };
  const chooseType = (nextType: MovementType) => {
    if (nextType === type) return;
    const hint = draft.accountHint;
    const mask = hint && /^[0-9]{4}$/.test(hint.suffix) ? new RegExp(`[*•x]+\\s*${hint.suffix}$`, "i") : null;
    const matches = mask ? selectableAccounts.filter(({ name }) => mask.test(name.trim())) : [];
    const suggestion = matches.length === 1 ? matches[0].id : "";
    setType(nextType);
    setCategory("");
    setAccount((hint?.role === "source" && nextType !== "income") || (hint?.role === "destination" && nextType === "income")
      ? suggestion : "");
    setDestination(nextType === "transfer" && hint?.role === "destination" ? suggestion : "");
  };

  const recent = type ? findRecentSuggestion(recentTransactions, type) : undefined;
  const suggest = (id: string | undefined, current: string, items: { value: string; label: string }[], apply: (id: string) => void) => {
    const option = id && id !== current ? items.find(({ value }) => value === id) : undefined;
    return option && { label: option.label, onPress: () => apply(option.value) };
  };
  const categoryOptions = selectableCategories.map(({ id, name }) => ({ value: id, label: name }));

  const save = async () => {
    if (saving.current || !isCurrent() || (!attempt.current && (!input || history.isFetching))) return;
    saving.current = true;
    setBusy(true);
    setSaveError("");
    Keyboard.dismiss();
    const finish = (id: string, notice: string) => {
      void queryClient.invalidateQueries({ queryKey: ["space", spaceId, "transactions"] });
      if (isCurrent()) {
        onSaved(id);
        notifySuccess(notice);
      }
    };
    try {
      if (!attempt.current && input) {
        writeId.current ??= newImportedExpenseId(spaceId);
        attempt.current = { id: writeId.current, input };
      }
      const currentAttempt = attempt.current;
      if (!currentAttempt) return;
      const saved = await saveImportedTransaction(spaceId, uid, currentAttempt.id, currentAttempt.input, isCurrent);
      finish(saved.id, "Movimiento guardado en Personal");
    } catch (error) {
      if (error instanceof ImportedTransactionAlreadySavedError && attempt.current) {
        finish(attempt.current.id, "Este movimiento ya estaba registrado");
        return;
      }
      let message = "No confirmamos el guardado. Reintenta para comprobar el mismo movimiento.";
      if (error instanceof ImportedExpenseValidationError) {
        attempt.current = undefined;
        message = error.message;
        void queryClient.invalidateQueries({ queryKey: ["space", spaceId] });
      } else if (isPermissionError(error)) {
        attempt.current = undefined;
        message = "No tienes permiso para guardar este movimiento. Revisa tu sesión o cierra este formulario.";
      }
      if (isCurrent()) setSaveError(message);
    } finally {
      saving.current = false;
      if (isCurrent()) setBusy(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={requestClose}>
      <FinanceFormScaffold scroll style={{ paddingBottom: insets.bottom }} footer={
        <>
          {saveError ? <Typography.BodyMedium accessibilityRole="alert" styles={styles.saveError}>{saveError}</Typography.BodyMedium> : null}
          <AppButton title={saveError && locked ? "Reintentar guardado" : type ? saveLabels[type] : "Registrar movimiento"}
            loading={busy} disabled={!locked && (!input || history.isFetching)} onPress={save} />
        </>
      }>
        <ScreenBackHeader title="Revisar movimiento" onBack={requestClose} />
        <View style={styles.note}>
          <MaterialIcons name="notifications-none" size={20} color={color.brand} importantForAccessibility="no" />
          <Typography.Caption styles={styles.noteText}>
            {type ? "Detectado en una alerta de tu banco. Confirma los datos." : "Detectado en una alerta de tu banco. Elige qué tipo de movimiento fue."}
          </Typography.Caption>
        </View>
        {duplicate && (
          <View accessibilityLiveRegion="polite" style={styles.warning}>
            <Typography.TitleSmall>Posible duplicado</Typography.TitleSmall>
            <Typography.Caption>Ya hay un movimiento similar para estas cuentas, monto y fecha.</Typography.Caption>
          </View>
        )}
        {historyIncomplete && <Typography.Caption>No pudimos comprobar todo el historial de ese día.</Typography.Caption>}
        <SegmentedTabs label="Tipo de movimiento" options={movementTypes} value={type} onChange={chooseType} disabled={locked || busy} />
        <AmountField
          label="Monto" currency="COP" amountMinor={amount} appearance="hero" onChangeAmount={setAmount}
          disabled={locked || busy}
          helperText={draft.amountIssue === "fractionalCOP" && amount === null
            ? "La alerta contiene centavos. Verifica el importe antes de ingresar un valor en pesos enteros."
            : undefined}
        />
        {type ? <>
          <SelectField label={type === "transfer" ? "Desde qué cuenta" : type === "income" ? "Recibir en" : "Pagar desde"}
            placeholder="Elegir cuenta" value={account || null} options={accountOptions}
            onChange={setAccount} disabled={locked || busy}
            suggestion={suggest(type === "transfer" ? recent?.sourceAccountId : recent?.accountId, account, accountOptions, setAccount)}
            helperText={!selectableAccounts.length ? "Crea primero una cuenta Personal en COP." : undefined} />
          {type === "transfer"
            ? <SelectField label="Hacia qué cuenta" placeholder="Elegir cuenta" value={destination || null} options={accountOptions}
              onChange={setDestination} disabled={locked || busy}
              suggestion={suggest(recent?.destinationAccountId, destination, accountOptions, setDestination)}
              errorText={destination && account === destination ? "Elige dos cuentas distintas." : undefined} />
            : <CategoryField type={type} value={category || null}
              suggestion={suggest(recent?.categoryId, category, categoryOptions, setCategory)}
              onChange={setCategory} disabled={locked || busy} />}
        </> : null}
        <DateAndTimeFields value={occurredAt} onChange={setOccurredAt} timezone={timezone} disabled={locked || busy}
          helperText={draft.civilTime ? undefined : "La alerta no incluía hora. Ajústala si corresponde."} />
        {type ? (
          <TextField label={type === "transfer" ? "Concepto (opcional)" : type === "income" ? "Quién te pagó" : "Dónde gastaste"} value={concepts[type] ?? ""}
            onChangeText={(value) => setConcepts((current) => ({ ...current, [type]: value }))}
            maxLength={80} disabled={locked || busy} />
        ) : null}
      </FinanceFormScaffold>
      {discard.dialog}
    </Modal>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: "row", alignItems: "center", gap: spacing[8] },
  noteText: { flex: 1, color: color.textMuted },
  warning: { padding: spacing[12], gap: spacing[4], borderRadius: 12, borderWidth: 1, borderColor: color.warning },
  saveError: { marginBottom: spacing[12] },
});
