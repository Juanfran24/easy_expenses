import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, LayoutChangeEvent, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { MaterialIcons } from "@expo/vector-icons";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import { DateTimeField } from "@/src/components/DateTimeField";
import { TextField } from "@/src/components/TextField";
import { FilterChip } from "@/src/components/FilterChip";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import AppRadio from "@/src/components/Inputs/AppRadio";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { ErrorState } from "@/src/components/ErrorState";
import Typography from "@/src/components/Typography";
import { isSafeAmountMinor } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { selectableSpaceCategories } from "@/src/features/categories/spaceCategoryHelpers";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useActiveSpace } from "@/src/features/spaces";
import { findRecentSuggestion } from "@/src/features/transactions/recentSuggestions";
import { useCreateTransaction } from "@/src/features/transactions/hooks/useCreateTransaction";
import { useTransactions } from "@/src/features/transactions/hooks/useTransactions";
import { useUpdateTransaction } from "@/src/features/transactions/hooks/useUpdateTransaction";
import { useCreateRecurringRule } from "@/src/features/recurrence/hooks/useCreateRecurringRule";
import { resolveRecurrenceStart } from "@/src/features/recurrence/resolveRecurrenceStart";
import {
  NewTransactionInput,
  TransactionUpdateInput,
} from "@/src/data/firebase/repositories/transactionsRepository";
import { classifyLoadError, Navigation } from "@/src/utils";
import { RootStackParamList } from "@/src/navigation";
import { TransactionType } from "@/src/models/FinanceTransaction";
import { RecurrenceRule } from "@/src/models/Bill";
import { color } from "@/src/shared/theme/colors";
import { formFieldGap, spacing } from "@/src/shared/theme/spacing";

type CreateTransactionV2RouteProp = RouteProp<RootStackParamList, "CreateTransactionV2">;
type Frequency = "weekly" | "monthly" | "yearly";
type EndType = "never" | "date" | "count";

const TYPE_OPTIONS: { label: string; value: TransactionType }[] = [
  { label: "Gasto", value: "expense" },
  { label: "Ingreso", value: "income" },
  { label: "Transferencia", value: "transfer" },
];
const COST_NATURE_OPTIONS = [
  { label: "Fijo", value: "fixed" },
  { label: "Variable", value: "variable" },
];
const FREQUENCY_OPTIONS = [
  { label: "Semanal", value: "weekly" },
  { label: "Mensual", value: "monthly" },
  { label: "Anual", value: "yearly" },
];
const END_OPTIONS = [
  { label: "Nunca", value: "never" },
  { label: "Fecha", value: "date" },
  { label: "Número de ocurrencias", value: "count" },
];
const WEEKDAY_OPTIONS = [
  { label: "Domingo", value: "0" },
  { label: "Lunes", value: "1" },
  { label: "Martes", value: "2" },
  { label: "Miércoles", value: "3" },
  { label: "Jueves", value: "4" },
  { label: "Viernes", value: "5" },
  { label: "Sábado", value: "6" },
];
const RECENT_LOOKBACK = 20;

const intervalLabel = (frequency: Frequency) => {
  if (frequency === "weekly") return "Repetir cada (semanas)";
  if (frequency === "monthly") return "Repetir cada (meses)";
  return "Repetir cada (años)";
};

type FieldKey =
  | "amount"
  | "account"
  | "sourceAccount"
  | "destinationAccount"
  | "category"
  | "frequency"
  | "interval"
  | "weekday"
  | "dayOfMonth"
  | "endsAt"
  | "count";
type FormErrors = Partial<Record<FieldKey, string>>;

const CreateTransactionV2 = () => {
  const navigation = Navigation();
  const route = useRoute<CreateTransactionV2RouteProp>();
  const { type: presetType, isEditing, transaction } = route.params ?? {};
  const { activeSpace } = useActiveSpace();
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const timezone =
    activeSpace?.space.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const recentQuery = useTransactions(RECENT_LOOKBACK);
  const createTransactionMutation = useCreateTransaction();
  const updateTransactionMutation = useUpdateTransaction();
  const createRecurringRuleMutation = useCreateRecurringRule();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const recentTransactions = useMemo(() => recentQuery.data ?? [], [recentQuery.data]);

  const [type, setType] = useState<TransactionType>(transaction?.type ?? presetType ?? "expense");
  const [amountMinor, setAmountMinor] = useState<number | null>(transaction?.amountMinor ?? null);
  const [occurredAt, setOccurredAt] = useState(
    transaction?.occurredAt ? new Date(transaction.occurredAt) : new Date()
  );
  const [accountId, setAccountId] = useState(transaction?.accountId ?? "");
  const [sourceAccountId, setSourceAccountId] = useState(transaction?.sourceAccountId ?? "");
  const [destinationAccountId, setDestinationAccountId] = useState(
    transaction?.destinationAccountId ?? ""
  );
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? "");
  const [payee, setPayee] = useState(transaction?.payee ?? "");
  const [note, setNote] = useState(transaction?.note ?? "");
  const [costNature, setCostNature] = useState<"" | "fixed" | "variable">(
    transaction?.costNature ?? ""
  );
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [intervalText, setIntervalText] = useState("1");
  const [weekday, setWeekday] = useState(String(occurredAt.getDay()));
  const [dayOfMonth, setDayOfMonth] = useState(String(occurredAt.getDate()));
  const [endType, setEndType] = useState<EndType>("never");
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [countText, setCountText] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  const scrollViewRef = useRef<ScrollView>(null);
  const fieldOffsets = useRef<Partial<Record<FieldKey, number>>>({});
  const isDirtyRef = useRef(false);
  const markDirty = () => {
    isDirtyRef.current = true;
  };
  const fieldLayout = (key: FieldKey) => (event: LayoutChangeEvent) => {
    fieldOffsets.current[key] = event.nativeEvent.layout.y;
  };
  const clearError = (key: FieldKey) =>
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));

  useEffect(() => {
    return navigation.addListener("beforeRemove", (event) => {
      if (!isDirtyRef.current) return;
      event.preventDefault();
      Alert.alert(
        "Descartar cambios",
        "Tienes cambios sin guardar. Quieres salir sin guardarlos?",
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Descartar",
            style: "destructive",
            onPress: () => navigation.dispatch(event.data.action),
          },
        ]
      );
    });
  }, [navigation]);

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
    return selectableSpaceCategories(categories, categoryType, categoryId ? [categoryId] : []).map(
      (category) => ({ label: category.name, value: category.id })
    );
  }, [categories, categoryType, categoryId]);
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
    if (nextType === "transfer") setIsRecurring(false);
    setErrors({});
    markDirty();
  };

  const isSaving =
    createTransactionMutation.isPending ||
    updateTransactionMutation.isPending ||
    createRecurringRuleMutation.isPending;

  const handleSave = async () => {
    const nextErrors: FormErrors = {};
    const invalidFields: FieldKey[] = [];
    const invalidate = (key: FieldKey, message: string) => {
      nextErrors[key] = message;
      invalidFields.push(key);
    };

    if (amountMinor === null || !isSafeAmountMinor(amountMinor)) {
      invalidate("amount", "El monto debe ser un valor mayor que cero.");
    }
    if (isTransfer) {
      if (!sourceAccountId) invalidate("sourceAccount", "Selecciona la cuenta de origen.");
      if (!destinationAccountId) {
        invalidate("destinationAccount", "Selecciona la cuenta de destino.");
      } else if (sourceAccountId && sourceAccountId === destinationAccountId) {
        invalidate(
          "destinationAccount",
          "La cuenta de origen y la de destino deben ser distintas."
        );
      }
    } else {
      if (!accountId) {
        invalidate(
          "account",
          type === "income" ? "Selecciona la cuenta destino." : "Selecciona la cuenta origen."
        );
      }
      if (!categoryId) invalidate("category", "Selecciona una categoría.");
    }

    const interval = Number(intervalText);
    const parsedDayOfMonth = Number(dayOfMonth);
    const count = Number(countText);
    if (isRecurring) {
      if (!frequency) invalidate("frequency", "Selecciona la frecuencia.");
      if (!Number.isInteger(interval) || interval < 1) {
        invalidate("interval", "El intervalo debe ser un entero mayor que cero.");
      }
      if (frequency === "weekly" && weekday === "") {
        invalidate("weekday", "Selecciona el día de la semana.");
      }
      if (
        frequency === "monthly" &&
        (!Number.isInteger(parsedDayOfMonth) || parsedDayOfMonth < 1 || parsedDayOfMonth > 31)
      ) {
        invalidate("dayOfMonth", "El día del mes debe estar entre 1 y 31.");
      }
      if (endType === "date" && !endsAt) {
        invalidate("endsAt", "Selecciona la fecha de fin.");
      }
      if (endType === "count" && (!Number.isInteger(count) || count < 1)) {
        invalidate("count", "El número de ocurrencias debe ser un entero mayor que cero.");
      }
    }

    setErrors(nextErrors);
    if (invalidFields.length > 0) {
      const y = fieldOffsets.current[invalidFields[0]] ?? 0;
      scrollViewRef.current?.scrollTo({ y: Math.max(0, y - spacing[16]), animated: true });
      return;
    }

    try {
      if (isEditing && transaction) {
        const patch: TransactionUpdateInput = {
          amountMinor: amountMinor!,
          currency,
          occurredAt,
          note: note.trim() || undefined,
        };
        if (isTransfer) {
          patch.sourceAccountId = sourceAccountId;
          patch.destinationAccountId = destinationAccountId;
        } else {
          patch.accountId = accountId;
          patch.categoryId = categoryId;
          patch.payee = payee.trim() || undefined;
          if (type === "expense" && costNature) patch.costNature = costNature;
        }
        await updateTransactionMutation.mutateAsync({ transactionId: transaction.id, patch });
      } else {
        const input: NewTransactionInput = {
          type,
          amountMinor: amountMinor!,
          currency,
          occurredAt,
          note: note.trim() || undefined,
        };
        if (isTransfer) {
          input.sourceAccountId = sourceAccountId;
          input.destinationAccountId = destinationAccountId;
        } else {
          input.accountId = accountId;
          input.categoryId = categoryId;
          input.payee = payee.trim() || undefined;
          if (type === "expense" && costNature) input.costNature = costNature;
        }
        await createTransactionMutation.mutateAsync(input);
      }
    } catch (error) {
      console.error("Error al guardar la transacción:", error);
      Alert.alert("Error", "No se pudo guardar la transacción. Inténtalo de nuevo.");
      return;
    }

    if (!isEditing && isRecurring && type !== "transfer") {
      const draft = {
        frequency,
        interval,
        weekday: frequency === "weekly" ? Number(weekday) : undefined,
        dayOfMonth: frequency === "monthly" ? parsedDayOfMonth : undefined,
      };
      const recurrence: RecurrenceRule = {
        ...draft,
        startsAt: resolveRecurrenceStart(draft, occurredAt, timezone),
        endsAt: endType === "date" ? endsAt : null,
        count: endType === "count" ? count : null,
      };
      try {
        await createRecurringRuleMutation.mutateAsync({
          type,
          amountMinor: amountMinor!,
          currency,
          categoryId,
          accountId,
          payee: payee.trim() || undefined,
          note: note.trim() || undefined,
          recurrence,
          timezone,
        });
      } catch (error) {
        console.error("Error al crear la regla recurrente:", error);
        isDirtyRef.current = false;
        Alert.alert(
          "Transaccion guardada",
          "La transaccion se guardo, pero no se pudo crear la regla recurrente. Puedes intentarlo de nuevo mas tarde."
        );
        navigation.goBack();
        return;
      }
    }

    isDirtyRef.current = false;
    Alert.alert(
      "Éxito",
      isEditing ? "Transacción actualizada correctamente" : "Transacción registrada correctamente"
    );
    navigation.goBack();
  };

  const loadError = accountsQuery.error ?? categoriesQuery.error;
  const hasBlockingError = accountsQuery.isError || categoriesQuery.isError;
  const title = isEditing
    ? "Editar movimiento"
    : type === "income"
      ? "Nuevo ingreso"
      : type === "transfer"
        ? "Nueva transferencia"
        : "Nuevo gasto";

  if (hasBlockingError) {
    const { message } = classifyLoadError(loadError);
    return (
      <ScreenScaffold>
        <AppTopBar title={title} onBack={() => navigation.goBack()} />
        <ErrorState
          message={message}
          onRetry={() => {
            accountsQuery.refetch();
            categoriesQuery.refetch();
          }}
        />
      </ScreenScaffold>
    );
  }

  const applySuggestion = (apply: () => void, errorKey: FieldKey) => {
    apply();
    clearError(errorKey);
    markDirty();
  };

  return (
    <ScreenScaffold
      footer={
        <AppButton
          title={isSaving ? "Guardando..." : isEditing ? "Guardar cambios" : "Agregar transacción"}
          onPress={handleSave}
          loading={isSaving}
          variant="primary"
        />
      }
    >
      <ScrollView
        ref={scrollViewRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <AppTopBar title={title} onBack={() => navigation.goBack()} />
        <View style={styles.form}>
          {isEditing ? (
            <View>
              <Typography.LabelMedium styles={styles.readOnlyLabel}>Tipo</Typography.LabelMedium>
              <Typography.BodyLarge>
                {TYPE_OPTIONS.find((option) => option.value === type)?.label}
              </Typography.BodyLarge>
            </View>
          ) : (
            <View>
              <Typography.LabelMedium styles={styles.typeLabel}>Tipo</Typography.LabelMedium>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.typeChips}
              >
                {TYPE_OPTIONS.map((option) => (
                  <FilterChip
                    key={option.value}
                    label={option.label}
                    selected={type === option.value}
                    onPress={() => changeType(option.value)}
                    testID={`transaction-type-${option.value}`}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          <View testID="field-amount" onLayout={fieldLayout("amount")}>
            <AmountField
              label="Monto"
              amountMinor={amountMinor}
              currency={currency}
              onChangeAmount={(value) => {
                setAmountMinor(value);
                clearError("amount");
                markDirty();
              }}
              error={!!errors.amount}
              errorText={errors.amount}
            />
          </View>

          {isTransfer ? (
            <>
              <View testID="field-sourceAccount" onLayout={fieldLayout("sourceAccount")}>
                <SelectField
                  label="Cuenta origen"
                  placeholder={accountsQuery.isLoading ? "Cargando cuentas..." : "Seleccionar"}
                  options={accountItems}
                  value={sourceAccountId}
                  onChange={(value) => {
                    setSourceAccountId(value);
                    clearError("sourceAccount");
                    markDirty();
                  }}
                  errorText={errors.sourceAccount}
                />
              </View>
              {sourceSuggestionLabel ? (
                <SuggestionChip
                  label={sourceSuggestionLabel}
                  onPress={() =>
                    applySuggestion(
                      () => setSourceAccountId(recentSuggestion!.sourceAccountId!),
                      "sourceAccount"
                    )
                  }
                />
              ) : null}
              <View testID="field-destinationAccount" onLayout={fieldLayout("destinationAccount")}>
                <SelectField
                  label="Cuenta destino"
                  placeholder={accountsQuery.isLoading ? "Cargando cuentas..." : "Seleccionar"}
                  options={accountItems}
                  value={destinationAccountId}
                  onChange={(value) => {
                    setDestinationAccountId(value);
                    clearError("destinationAccount");
                    markDirty();
                  }}
                  errorText={errors.destinationAccount}
                />
              </View>
              {destinationSuggestionLabel ? (
                <SuggestionChip
                  label={destinationSuggestionLabel}
                  onPress={() =>
                    applySuggestion(
                      () => setDestinationAccountId(recentSuggestion!.destinationAccountId!),
                      "destinationAccount"
                    )
                  }
                />
              ) : null}
            </>
          ) : (
            <>
              <View testID="field-account" onLayout={fieldLayout("account")}>
                <SelectField
                  label={type === "income" ? "Cuenta destino" : "Cuenta origen"}
                  placeholder={accountsQuery.isLoading ? "Cargando cuentas..." : "Seleccionar"}
                  options={accountItems}
                  value={accountId}
                  onChange={(value) => {
                    setAccountId(value);
                    clearError("account");
                    markDirty();
                  }}
                  errorText={errors.account}
                />
              </View>
              {accountSuggestionLabel ? (
                <SuggestionChip
                  label={accountSuggestionLabel}
                  onPress={() =>
                    applySuggestion(() => setAccountId(recentSuggestion!.accountId!), "account")
                  }
                />
              ) : null}
              <View testID="field-category" onLayout={fieldLayout("category")}>
                <SelectField
                  label="Categoría"
                  placeholder={
                    categoriesQuery.isLoading
                      ? "Cargando categorías..."
                      : categoryItems.length === 0
                        ? "No hay categorías todavía"
                        : "Seleccionar"
                  }
                  options={categoryItems}
                  value={categoryId}
                  onChange={(value) => {
                    setCategoryId(value);
                    clearError("category");
                    markDirty();
                  }}
                  errorText={errors.category}
                />
              </View>
              {categorySuggestionLabel ? (
                <SuggestionChip
                  label={categorySuggestionLabel}
                  onPress={() =>
                    applySuggestion(() => setCategoryId(recentSuggestion!.categoryId!), "category")
                  }
                />
              ) : null}
            </>
          )}

          <DateTimeField
            label="Fecha y hora"
            value={occurredAt}
            onChange={(value) => {
              setOccurredAt(value);
              markDirty();
            }}
            variant="datetime"
            timezone={timezone}
          />

          {!isTransfer ? (
            <TextField
              label="Comercio/pagador (opcional)"
              placeholder="Ejemplo: Éxito"
              value={payee}
              onChangeText={(value) => {
                setPayee(value);
                markDirty();
              }}
              maxLength={40}
            />
          ) : null}

          {type === "expense" ? (
            <AppRadio
              label="Naturaleza (opcional)"
              value={costNature}
              onValueChange={(value) => {
                setCostNature(value as "fixed" | "variable");
                markDirty();
              }}
              items={COST_NATURE_OPTIONS}
            />
          ) : null}

          <AppTextInput
            style={styles.textArea}
            label="Nota (opcional)"
            placeholder="Ingresar nota"
            value={note}
            onChangeText={(value) => {
              setNote(value);
              markDirty();
            }}
            multiline
            numberOfLines={4}
          />

          {!isEditing && !isTransfer ? (
            <View style={styles.recurrenceSection}>
              <AppSwitch
                label="Hacer recurrente"
                value={isRecurring}
                onValueChange={(value) => {
                  setIsRecurring(value);
                  setErrors({});
                  markDirty();
                }}
              />
              {isRecurring ? (
                <View style={styles.recurrenceFields}>
                  <View testID="field-frequency" onLayout={fieldLayout("frequency")}>
                    <SelectField
                      label="Frecuencia"
                      options={FREQUENCY_OPTIONS}
                      value={frequency}
                      onChange={(value) => {
                        setFrequency(value as Frequency);
                        clearError("frequency");
                        markDirty();
                      }}
                      errorText={errors.frequency}
                    />
                  </View>
                  <View testID="field-interval" onLayout={fieldLayout("interval")}>
                    <TextField
                      label={intervalLabel(frequency)}
                      type="number"
                      value={intervalText}
                      onChangeText={(value) => {
                        setIntervalText(value);
                        clearError("interval");
                        markDirty();
                      }}
                      errorText={errors.interval}
                    />
                  </View>
                  {frequency === "weekly" ? (
                    <View testID="field-weekday" onLayout={fieldLayout("weekday")}>
                      <SelectField
                        label="Día de la semana"
                        options={WEEKDAY_OPTIONS}
                        value={weekday}
                        onChange={(value) => {
                          setWeekday(value);
                          clearError("weekday");
                          markDirty();
                        }}
                        errorText={errors.weekday}
                      />
                    </View>
                  ) : null}
                  {frequency === "monthly" ? (
                    <View testID="field-dayOfMonth" onLayout={fieldLayout("dayOfMonth")}>
                      <TextField
                        label="Día del mes"
                        type="number"
                        value={dayOfMonth}
                        placeholder="1-31"
                        onChangeText={(value) => {
                          setDayOfMonth(value);
                          clearError("dayOfMonth");
                          markDirty();
                        }}
                        errorText={errors.dayOfMonth}
                      />
                    </View>
                  ) : null}
                  <SelectField
                    label="Fin"
                    options={END_OPTIONS}
                    value={endType}
                    onChange={(value) => {
                      setEndType(value as EndType);
                      markDirty();
                    }}
                  />
                  {endType === "date" ? (
                    <View testID="field-endsAt" onLayout={fieldLayout("endsAt")}>
                      <DateTimeField
                        label="Fecha de fin"
                        value={endsAt}
                        onChange={(value) => {
                          setEndsAt(value);
                          clearError("endsAt");
                          markDirty();
                        }}
                        variant="date"
                        errorText={errors.endsAt}
                      />
                    </View>
                  ) : null}
                  {endType === "count" ? (
                    <View testID="field-count" onLayout={fieldLayout("count")}>
                      <TextField
                        label="Número de ocurrencias"
                        type="number"
                        value={countText}
                        onChangeText={(value) => {
                          setCountText(value);
                          clearError("count");
                          markDirty();
                        }}
                        errorText={errors.count}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </ScreenScaffold>
  );
};

const SuggestionChip = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <TouchableOpacity
    style={styles.suggestionChip}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`Usar reciente: ${label}`}
  >
    <MaterialIcons name="history" size={16} color={color.brand} importantForAccessibility="no" />
    <Typography.LabelMedium styles={styles.suggestionText}>
      Usar reciente: {label}
    </Typography.LabelMedium>
  </TouchableOpacity>
);

export default CreateTransactionV2;

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing[24],
  },
  form: {
    gap: formFieldGap,
    paddingTop: spacing[16],
  },
  typeLabel: {
    color: color.textPrimary,
    marginBottom: spacing[8],
  },
  typeChips: {
    flexDirection: "row",
    gap: spacing[8],
  },
  readOnlyLabel: {
    color: color.textMuted,
    marginBottom: spacing[8],
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  recurrenceSection: {
    gap: formFieldGap,
  },
  recurrenceFields: {
    gap: formFieldGap,
  },
  suggestionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[4],
    marginTop: -spacing[12],
    alignSelf: "flex-start",
    minHeight: 44,
  },
  suggestionText: {
    color: color.brand,
  },
});
