import React, { useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, ScrollView, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { MaterialIcons } from "@expo/vector-icons";
import { RouteProp, useRoute } from "@react-navigation/native";
import { FinanceFormScaffold } from "@/src/components/FinanceFormScaffold";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { AppButton } from "@/src/components/AppButton";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import { DateAndTimeFields } from "@/src/components/DateTimeField/DateAndTimeFields";
import { TextField } from "@/src/components/TextField";
import { OptionalFields } from "@/src/components/PlanningForm";
import { FilterChip } from "@/src/components/FilterChip";
import { ErrorState } from "@/src/components/ErrorState";
import Typography from "@/src/components/Typography";
import { UnconfirmedWriteError, type WriteAttempt } from "@/src/data/firebase/documentAccess";
import { isSafeAmountMinor } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { GoalContributionLockedError } from "@/src/features/goals/goalInvariants";
import { CategoryField } from "@/src/features/categories/CategoryField";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useActiveSpace } from "@/src/features/spaces";
import { ArchivedSelectionError } from "@/src/features/transactions/transactionInvariants";
import { findRecentSuggestion } from "@/src/features/transactions/recentSuggestions";
import { useCreateTransaction } from "@/src/features/transactions/hooks/useCreateTransaction";
import { useTransactions } from "@/src/features/transactions/hooks/useTransactions";
import { useUpdateTransaction } from "@/src/features/transactions/hooks/useUpdateTransaction";
import { useScheduleNextPayment } from "@/src/features/bills/hooks/useScheduleNextPayment";
import { nextRepeat, type RepeatFrequency } from "@/src/features/recurrence/nextRepeat";
import {
  NewTransactionInput,
  TransactionUpdateInput,
} from "@/src/data/firebase/repositories/transactionsRepository";
import { summarizeLoad, Navigation } from "@/src/utils";
import { formatDayInSentence } from "@/src/utils/dateFormat";
import { RootStackParamList } from "@/src/navigation";
import { TransactionType } from "@/src/models/FinanceTransaction";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";

type CreateTransactionV2RouteProp = RouteProp<RootStackParamList, "CreateTransactionV2">;

const TYPE_OPTIONS = [
  { label: "Gasto", value: "expense", testID: "transaction-type-expense" },
  { label: "Ingreso", value: "income", testID: "transaction-type-income" },
  { label: "Transferencia", value: "transfer", testID: "transaction-type-transfer" },
] as const;
const REPEAT_OPTIONS: { label: string; value: RepeatFrequency | null }[] = [
  { label: "No", value: null },
  { label: "Cada semana", value: "weekly" },
  { label: "Cada mes", value: "monthly" },
  { label: "Cada año", value: "yearly" },
];
const RECENT_LOOKBACK = 20;

type FieldKey =
  | "amount"
  | "account"
  | "sourceAccount"
  | "destinationAccount"
  | "category";
type FormErrors = Partial<Record<FieldKey, string>>;

const CreateTransactionV2 = () => {
  const navigation = Navigation();
  const route = useRoute<CreateTransactionV2RouteProp>();
  const { type: presetType, accountId: presetAccountId = "", isEditing, transaction } = route.params ?? {};
  const { activeSpace } = useActiveSpace();
  const canWrite = !!activeSpace && activeSpace.role !== "viewer";
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const timezone =
    activeSpace?.space.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const recentQuery = useTransactions(RECENT_LOOKBACK);
  const attempt = useRef<WriteAttempt>({});
  const sentAsRepeating = useRef(false);
  const createTransactionMutation = useCreateTransaction();
  const updateTransactionMutation = useUpdateTransaction();
  const scheduleNextPayment = useScheduleNextPayment();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const recentTransactions = useMemo(() => recentQuery.data ?? [], [recentQuery.data]);

  const [type, setType] = useState<TransactionType>(transaction?.type ?? presetType ?? "expense");
  const [amountMinor, setAmountMinor] = useState<number | null>(transaction?.amountMinor ?? null);
  const [occurredAt, setOccurredAt] = useState(
    transaction?.occurredAt ? new Date(transaction.occurredAt) : new Date()
  );
  const [accountId, setAccountId] = useState(transaction?.accountId ?? presetAccountId);
  const [sourceAccountId, setSourceAccountId] = useState(transaction?.sourceAccountId ?? presetAccountId);
  const [destinationAccountId, setDestinationAccountId] = useState(
    transaction?.destinationAccountId ?? ""
  );
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? "");
  const [payee, setPayee] = useState(transaction?.payee ?? "");
  const [note, setNote] = useState(transaction?.note ?? "");
  const [repeat, setRepeat] = useState<RepeatFrequency | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  const scrollViewRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const fieldNodes = useRef<Partial<Record<FieldKey, View>>>({});
  const fieldNode = (key: FieldKey) => (node: View | null) => { fieldNodes.current[key] = node ?? undefined; };
  const fieldOffsets = useRef<Partial<Record<FieldKey, number>>>({});
  const discard = useDiscardChanges(navigation, [
    type, amountMinor, occurredAt, accountId, sourceAccountId, destinationAccountId, categoryId,
    payee, note, repeat,
  ]);
  const notifySuccess = useSuccessNotice();
  const fieldLayout = (key: FieldKey) => (event: LayoutChangeEvent) => {
    fieldOffsets.current[key] = event.nativeEvent.layout.y;
  };
  const clearError = (key: FieldKey) =>
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));

  const isTransfer = type === "transfer";
  const categoryType = type === "income" || type === "expense" ? type : undefined;
  const accountItems = useMemo(() => {
    const keepIds = [accountId, sourceAccountId, destinationAccountId].filter(Boolean);
    return selectableAccounts(accounts, keepIds).map((account) => ({
      label: account.name,
      value: account.id,
    }));
  }, [accounts, accountId, sourceAccountId, destinationAccountId]);
  const categoryItems = useMemo(() => {
    if (!categoryType) return [];
    return categories.filter((category) => category.type === categoryType && !category.archivedAt)
      .map((category) => ({ label: category.name, value: category.id }));
  }, [categories, categoryType]);
  const recentSuggestion = useMemo(
    () => findRecentSuggestion(recentTransactions, type),
    [recentTransactions, type]
  );
  const findLabel = (items: { label: string; value: string }[], value?: string) =>
    value ? items.find((item) => item.value === value)?.label : undefined;
  const accountSuggestionLabel =
    !isTransfer && recentSuggestion?.accountId !== accountId
      ? findLabel(accountItems, recentSuggestion?.accountId)
      : undefined;
  const categorySuggestionLabel =
    !isTransfer && recentSuggestion?.categoryId !== categoryId
      ? findLabel(categoryItems, recentSuggestion?.categoryId)
      : undefined;
  const sourceSuggestionLabel =
    isTransfer && recentSuggestion?.sourceAccountId !== sourceAccountId
      ? findLabel(accountItems, recentSuggestion?.sourceAccountId)
      : undefined;
  const destinationSuggestionLabel =
    isTransfer && recentSuggestion?.destinationAccountId !== destinationAccountId
      ? findLabel(accountItems, recentSuggestion?.destinationAccountId)
      : undefined;

  const changeType = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType !== "expense") setRepeat(null);
    setCategoryId("");
    setErrors({});
  };

  const nextPayment = useMemo(
    () => !isEditing && type === "expense" && repeat ? nextRepeat(repeat, occurredAt, timezone) : null,
    [isEditing, type, repeat, occurredAt, timezone]
  );

  const isSaving =
    createTransactionMutation.isPending ||
    updateTransactionMutation.isPending ||
    scheduleNextPayment.isPending;

  const handleSave = async () => {
    if (!canWrite) return;
    const nextErrors: FormErrors = {};
    const invalidFields: FieldKey[] = [];
    const invalidate = (key: FieldKey, message: string) => {
      nextErrors[key] = message;
      invalidFields.push(key);
    };

    if (amountMinor === null || !isSafeAmountMinor(amountMinor)) {
      invalidate("amount", "Escribe un monto mayor que cero.");
    }
    if (isTransfer) {
      if (!sourceAccountId) invalidate("sourceAccount", "Elige desde qué cuenta sale.");
      if (!destinationAccountId) {
        invalidate("destinationAccount", "Elige a qué cuenta llega.");
      } else if (sourceAccountId && sourceAccountId === destinationAccountId) {
        invalidate(
          "destinationAccount",
          "Elige dos cuentas distintas."
        );
      }
    } else {
      if (!accountId) {
        invalidate(
          "account",
          type === "income" ? "Elige en qué cuenta lo recibiste." : "Elige con qué cuenta pagaste."
        );
      }
      if (!categoryId) invalidate("category", "Elige una categoría.");
    }

    setErrors(nextErrors);
    if (invalidFields.length > 0) {
      const y = fieldOffsets.current[invalidFields[0]] ?? 0;
      const scrollTo = (offset: number) => scrollViewRef.current?.scrollTo({ y: Math.max(0, offset - spacing[16]), animated: true });
      const target = fieldNodes.current[invalidFields[0]];
      if (target && contentRef.current) target.measureLayout(contentRef.current, (_x, offset) => scrollTo(offset), () => scrollTo(y));
      else scrollTo(y);
      return;
    }

    try {
      if (isEditing && transaction) {
        const patch: TransactionUpdateInput = {
          amountMinor: amountMinor!,
          currency,
          occurredAt,
          note: note.trim() || null,
        };
        if (isTransfer) {
          patch.sourceAccountId = sourceAccountId;
          patch.destinationAccountId = destinationAccountId;
        } else {
          patch.accountId = accountId;
          patch.categoryId = categoryId;
          patch.payee = payee.trim() || null;
        }
        await updateTransactionMutation.mutateAsync({ transactionId: transaction.id, patch });
      } else {
        const input: NewTransactionInput = {
          type,
          amountMinor: amountMinor!,
          currency,
          occurredAt,
          note: note.trim() || undefined,
          attempt: attempt.current,
        };
        // Las reglas no dejan quitar costNature: un reintento sin repetición lo corrige en vez de omitirlo.
        if (sentAsRepeating.current) input.costNature = "variable";
        if (isTransfer) {
          input.sourceAccountId = sourceAccountId;
          input.destinationAccountId = destinationAccountId;
        } else {
          input.accountId = accountId;
          input.categoryId = categoryId;
          input.payee = payee.trim() || undefined;
          // «fixed» is how a repeating expense is stored.
          if (nextPayment) input.costNature = "fixed";
        }
        sentAsRepeating.current ||= input.costNature === "fixed";
        await createTransactionMutation.mutateAsync(input);
      }
    } catch (error) {
      if (error instanceof UnconfirmedWriteError) {
        AppDialog.alert("Cambio sin confirmar", error.message);
        return;
      }
      if (error instanceof GoalContributionLockedError) {
        AppDialog.alert("No se puede cambiar", error.message);
        return;
      }
      if (error instanceof ArchivedSelectionError) {
        AppDialog.alert("Revisa los datos", error.message);
        return;
      }
      console.error("Error al guardar la transacción:", error);
      AppDialog.alert("No se guardó el movimiento", "Revisa tu conexión e inténtalo de nuevo. Tus datos siguen aquí.");
      return;
    }

    if (nextPayment && activeSpace) {
      try {
        await scheduleNextPayment.mutateAsync({
          spaceId: activeSpace.space.id,
          household: activeSpace.space.type === "household",
          bill: {
            name: payee.trim() || categories.find((category) => category.id === categoryId)?.name || "Pago",
            defaultAmountMinor: amountMinor!,
            currency,
            categoryId,
            defaultAccountId: accountId,
            note: note.trim() || undefined,
            recurrence: nextPayment,
            timezone,
          },
        });
      } catch (error) {
        console.error("Error al programar el próximo pago:", error);
        AppDialog.alert(
          "El gasto quedó registrado",
          error instanceof UnconfirmedWriteError
            ? "Aún no pudimos confirmar el próximo pago. Cuando vuelva la conexión, mira si ya aparece en Pagos programados antes de crearlo."
            : "No pudimos programar el próximo pago. Revisa Pagos programados y, si no aparece, créalo ahí."
        );
        discard.leaveAfterSave(() => navigation.goBack());
        return;
      }
    }

    notifySuccess(isEditing ? "Movimiento actualizado" : isTransfer ? "Transferencia registrada" : type === "income" ? "Ingreso registrado" : nextPayment ? "Gasto registrado y próximo pago programado" : "Gasto registrado");
    discard.leaveAfterSave(() => navigation.goBack());
  };

  const { blockingMessage } = summarizeLoad([accountsQuery, categoriesQuery]);
  const title = isEditing
    ? "Editar movimiento"
    : type === "income"
      ? "Nuevo ingreso"
      : type === "transfer"
        ? "Nueva transferencia"
        : "Nuevo gasto";

  if (blockingMessage) {
    return (
      <FinanceFormScaffold>
        {discard.dialog}
        <ScreenBackHeader title={title} onBack={() => navigation.goBack()} />
        <ErrorState
          message={blockingMessage}
          onRetry={() => {
            accountsQuery.refetch();
            categoriesQuery.refetch();
          }}
        />
      </FinanceFormScaffold>
    );
  }

  const applySuggestion = (apply: () => void, errorKey: FieldKey) => {
    apply();
    clearError(errorKey);
  };

  return (
    <FinanceFormScaffold
      scroll
      scrollRef={scrollViewRef}
      footer={
        <AppButton
          title={isEditing ? "Guardar cambios" : isTransfer ? "Registrar transferencia" : type === "income" ? "Registrar ingreso" : "Registrar gasto"}
          onPress={handleSave}
          disabled={!canWrite}
          loading={isSaving}
          variant="primary"
        />
      }
    >
        {discard.dialog}
        <View ref={contentRef} collapsable={false} pointerEvents={isSaving ? "none" : "auto"} style={styles.content}>
        <ScreenBackHeader title={title} onBack={() => navigation.goBack()} />
          {isEditing ? (
            <View>
              <Typography.LabelMedium styles={styles.readOnlyLabel}>Tipo</Typography.LabelMedium>
              <Typography.BodyLarge>
                {TYPE_OPTIONS.find((option) => option.value === type)?.label}
              </Typography.BodyLarge>
            </View>
          ) : (
            <SegmentedTabs label="Tipo de movimiento" options={TYPE_OPTIONS} value={type} onChange={changeType} disabled={isSaving} />
          )}

          <View ref={fieldNode("amount")} testID="field-amount" onLayout={fieldLayout("amount")}>
            <AmountField
              appearance="hero"
              disabled={isSaving}
              label="Monto"
              amountMinor={amountMinor}
              currency={currency}
              onChangeAmount={(value) => {
                setAmountMinor(value);
                clearError("amount");
              }}
              error={!!errors.amount}
              errorText={errors.amount}
            />
          </View>
        <View style={styles.fields}>
          {!accountsQuery.isLoading && accountItems.length < (isTransfer ? 2 : 1) ? <View style={styles.accountHint}>
            <Typography.BodyMedium styles={{ color: color.textSecondary }}>{isTransfer ? "Necesitas dos cuentas distintas para registrar una transferencia." : "Crea una cuenta para indicar dónde se mueve tu dinero."}</Typography.BodyMedium>
            <AppButton variant="text" title="Crear cuenta" onPress={() => navigation.navigate("CreateAccount", {})} />
          </View> : null}

          {isTransfer ? (
            <>
              <View ref={fieldNode("sourceAccount")} testID="field-sourceAccount" onLayout={fieldLayout("sourceAccount")}>
                <SelectField
                  label="Desde qué cuenta"
                  placeholder={accountsQuery.isLoading ? "Cargando cuentas…" : "Elegir cuenta"}
                  options={accountItems}
                  value={sourceAccountId}
                  onChange={(value) => {
                    setSourceAccountId(value);
                    clearError("sourceAccount");
                  }}
                  errorText={errors.sourceAccount}
                  suggestion={sourceSuggestionLabel ? {
                    label: sourceSuggestionLabel,
                    onPress: () => applySuggestion(() => setSourceAccountId(recentSuggestion!.sourceAccountId!), "sourceAccount"),
                  } : undefined}
                />
              </View>
              <View ref={fieldNode("destinationAccount")} testID="field-destinationAccount" onLayout={fieldLayout("destinationAccount")}>
                <SelectField
                  label="Hacia qué cuenta"
                  placeholder={accountsQuery.isLoading ? "Cargando cuentas…" : "Elegir cuenta"}
                  options={accountItems}
                  value={destinationAccountId}
                  onChange={(value) => {
                    setDestinationAccountId(value);
                    clearError("destinationAccount");
                  }}
                  errorText={errors.destinationAccount}
                  suggestion={destinationSuggestionLabel ? {
                    label: destinationSuggestionLabel,
                    onPress: () => applySuggestion(() => setDestinationAccountId(recentSuggestion!.destinationAccountId!), "destinationAccount"),
                  } : undefined}
                />
              </View>
            </>
          ) : (
            <>
              <View ref={fieldNode("account")} testID="field-account" onLayout={fieldLayout("account")}>
                <SelectField
                  label={type === "income" ? "Recibir en" : "Pagar desde"}
                  placeholder={accountsQuery.isLoading ? "Cargando cuentas…" : "Elegir cuenta"}
                  options={accountItems}
                  value={accountId}
                  onChange={(value) => {
                    setAccountId(value);
                    clearError("account");
                  }}
                  errorText={errors.account}
                  suggestion={accountSuggestionLabel ? {
                    label: accountSuggestionLabel,
                    onPress: () => applySuggestion(() => setAccountId(recentSuggestion!.accountId!), "account"),
                  } : undefined}
                />
              </View>
              <View ref={fieldNode("category")} testID="field-category" onLayout={fieldLayout("category")}>
                <CategoryField
                  type={type}
                  value={categoryId}
                  onChange={(value) => {
                    setCategoryId(value);
                    clearError("category");
                  }}
                  disabled={isSaving}
                  errorText={errors.category}
                  suggestion={categorySuggestionLabel ? {
                    label: categorySuggestionLabel,
                    onPress: () => applySuggestion(() => setCategoryId(recentSuggestion!.categoryId!), "category"),
                  } : undefined}
                  onCreateNew={activeSpace ? () => navigation.navigate("CreateCategory", { spaceId: activeSpace.space.id, type, lockType: true }) : undefined}
                />
              </View>
            </>
          )}

          <DateAndTimeFields value={occurredAt} onChange={setOccurredAt} timezone={timezone} disabled={isSaving} />

          {!isEditing && type === "expense" ? (
            <View style={styles.repeat}>
              <Typography.LabelMedium>¿Se repite?</Typography.LabelMedium>
              <View style={styles.chips}>
                {REPEAT_OPTIONS.map((option) => (
                  <FilterChip key={option.label} appearance="subtle" label={option.label} selected={repeat === option.value} onPress={() => setRepeat(option.value)} />
                ))}
              </View>
              {nextPayment ? (
                <View style={styles.nextPayment} accessibilityLiveRegion="polite">
                  <MaterialIcons name="event-available" size={22} color={color.textPrimary} importantForAccessibility="no" />
                  <View style={styles.nextPaymentCopy}>
                    <Typography.LabelLarge>{`Próximo pago: ${formatDayInSentence(nextPayment.startsAt, timezone)}`}</Typography.LabelLarge>
                    <Typography.Caption styles={{ color: color.textSecondary }}>Lo verás en Pagos programados. Cuando lo pagues, márcalo ahí y el gasto se registra solo.</Typography.Caption>
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          <OptionalFields title={isTransfer ? "Nota" : type === "income" ? "Quién te pagó y nota" : "Dónde gastaste y nota"} initiallyOpen={!!(payee || note)}>
          {!isTransfer ? (
            <TextField
              label={type === "income" ? "Quién te pagó" : "Dónde gastaste"}
              placeholder={type === "income" ? "Ejemplo: Empresa, cliente" : "Ejemplo: Supermercado"}
              value={payee}
              onChangeText={(value) => {
                setPayee(value);
              }}
              maxLength={40}
            />
          ) : null}

            <TextField
              label="Nota"
              placeholder="Escribe una nota"
              value={note}
              onChangeText={(value) => {
                setNote(value);
              }}
              multiline
              numberOfLines={4}
              maxLength={1000}
            />
          </OptionalFields>

        </View>
        </View>
    </FinanceFormScaffold>
  );
};

export default CreateTransactionV2;

const styles = StyleSheet.create({
  accountHint: { borderLeftWidth: 2, borderLeftColor: color.borderControl, paddingLeft: 12, gap: 4 },
  content: { gap: spacing[16] },
  fields: { gap: spacing[16] },
  readOnlyLabel: {
    color: color.textMuted,
    marginBottom: spacing[8],
  },
  repeat: { gap: spacing[8] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing[8] },
  nextPayment: { flexDirection: "row", gap: spacing[12], padding: spacing[16], borderRadius: 12, borderWidth: 1, borderColor: color.borderSubtle, backgroundColor: color.surface },
  nextPaymentCopy: { flex: 1, gap: spacing[4] },
});
