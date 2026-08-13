import React, { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import { AppSelect } from "@/src/components/Inputs/AppSelect";
import AppRadio from "@/src/components/Inputs/AppRadio";
import { AppDateField } from "@/src/components/Inputs/AppDateField";
import { ErrorState } from "@/src/components/ErrorState";
import Typography from "@/src/components/Typography";
import { FlexBox } from "@/src/components/FlexBox";
import colors from "@/src/constants/colors";
import { formatMoney, isSafeAmountMinor, parseMoneyInput } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
// Imports directos (no el barrel `@/src/features/categories`): ese barrel
// también reexporta `useCategories`/`useCreateCategory`/`useUpdateCategory`
// (legado, v1), que arrastran `categoriesRepository.ts` → `database` →
// AsyncStorage nativo real en cualquier test que importe este archivo, aun
// sin usarlos. Mismo problema evitado en `features/transactions/hooks/*`.
import { selectableSpaceCategories } from "@/src/features/categories/spaceCategoryHelpers";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useUserSpaces } from "@/src/features/spaces";
import { findRecentSuggestion } from "@/src/features/transactions/recentSuggestions";
import { useCreateTransaction } from "@/src/features/transactions/hooks/useCreateTransaction";
import { useTransactions } from "@/src/features/transactions/hooks/useTransactions";
import { useUpdateTransaction } from "@/src/features/transactions/hooks/useUpdateTransaction";
import {
  NewTransactionInput,
  TransactionUpdateInput,
} from "@/src/data/firebase/repositories/transactionsRepository";
import { useStore } from "@/src/store";
import { classifyLoadError, Navigation } from "@/src/utils";
import { RootStackParamList } from "@/src/navigation";
import { TransactionType } from "@/src/models/FinanceTransaction";

type CreateTransactionV2RouteProp = RouteProp<RootStackParamList, "CreateTransactionV2">;

// Plan §8.2/anexo §8.4: el tipo es "la decisión que cambia el resto del
// formulario" — primer campo, valores canónicos v2 (income/expense/transfer,
// no "ingreso"/"gasto" legado).
const TYPE_OPTIONS: { label: string; value: TransactionType }[] = [
  { label: "Gasto", value: "expense" },
  { label: "Ingreso", value: "income" },
  { label: "Transferencia", value: "transfer" },
];

const COST_NATURE_OPTIONS = [
  { label: "Fijo", value: "fixed" },
  { label: "Variable", value: "variable" },
];

// Sugerencias recientes (anexo §7.2): no hace falta el historial completo,
// solo lo último para encontrar la cuenta/categoría más reciente por tipo.
const RECENT_LOOKBACK = 20;

// Combina la fecha elegida en AppDateField (solo día) con la hora que ya
// tenía `occurredAt` — AppDateField no ofrece selector de hora todavía
// (DateTimeField, anexo §6.1, sigue sin construirse); "Fecha y hora" queda
// satisfecho usando la hora de creación/edición en vez de una elegida a
// mano, decisión de alcance explícita para no adelantar esa primitiva aquí.
const combineDateKeepingTime = (datePart: Date, timeSource: Date): Date => {
  const combined = new Date(datePart);
  combined.setHours(
    timeSource.getHours(),
    timeSource.getMinutes(),
    timeSource.getSeconds(),
    timeSource.getMilliseconds()
  );
  return combined;
};

const CreateTransactionV2 = () => {
  const navigation = Navigation();
  const route = useRoute<CreateTransactionV2RouteProp>();
  const { type: presetType, isEditing, transaction } = route.params ?? {};

  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { data: userSpaces } = useUserSpaces();
  const currency =
    userSpaces?.find((entry) => entry.space.id === activeSpaceId)?.space.baseCurrency ?? "COP";

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const recentQuery = useTransactions(RECENT_LOOKBACK);
  const createTransactionMutation = useCreateTransaction();
  const updateTransactionMutation = useUpdateTransaction();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const recentTransactions = useMemo(() => recentQuery.data ?? [], [recentQuery.data]);

  // Mismo patrón que CreateAccount (S-04.4): el tipo no es editable al
  // editar — más estricto de lo que exige la invariante §9.1 ("no puede
  // cambiar de tipo si está vinculada a una obligación"), pero consistente
  // con la única otra pantalla v2 que ya decide esto, y evita construir un
  // AppRadio parcialmente deshabilitado solo para este caso.
  const [type, setType] = useState<TransactionType>(
    transaction?.type ?? presetType ?? "expense"
  );
  const [amountText, setAmountText] = useState(() =>
    formatMoney(transaction?.amountMinor ?? 0, currency)
  );
  const [amountError, setAmountError] = useState<string | undefined>();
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

  const handleAmountChange = (text: string) => {
    const parsed = parseMoneyInput(text, currency);
    setAmountText(Number.isNaN(parsed) ? "" : formatMoney(parsed, currency));
    setAmountError(undefined);
  };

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
    const keepIds = categoryId ? [categoryId] : [];
    return selectableSpaceCategories(categories, categoryType, keepIds).map((category) => ({
      label: category.name,
      value: category.id,
    }));
  }, [categories, categoryType, categoryId]);

  // anexo §7.2: "mostrar cuenta y categoría recientes como sugerencias, sin
  // seleccionarlas de forma silenciosa" — nunca se aplica sola; solo se
  // ofrece si sigue siendo una opción seleccionable hoy.
  const recentSuggestion = useMemo(
    () => findRecentSuggestion(recentTransactions, type),
    [recentTransactions, type]
  );

  const findLabel = (items: { label: string; value: string }[], value?: string) =>
    value ? items.find((item) => item.value === value)?.label : undefined;

  const accountSuggestionLabel =
    !isTransfer && recentSuggestion?.accountId && recentSuggestion.accountId !== accountId
      ? findLabel(accountItems, recentSuggestion.accountId)
      : undefined;
  const categorySuggestionLabel =
    !isTransfer && recentSuggestion?.categoryId && recentSuggestion.categoryId !== categoryId
      ? findLabel(categoryItems, recentSuggestion.categoryId)
      : undefined;
  const sourceSuggestionLabel =
    isTransfer &&
    recentSuggestion?.sourceAccountId &&
    recentSuggestion.sourceAccountId !== sourceAccountId
      ? findLabel(accountItems, recentSuggestion.sourceAccountId)
      : undefined;
  const destinationSuggestionLabel =
    isTransfer &&
    recentSuggestion?.destinationAccountId &&
    recentSuggestion.destinationAccountId !== destinationAccountId
      ? findLabel(accountItems, recentSuggestion.destinationAccountId)
      : undefined;

  const loadError = accountsQuery.error ?? categoriesQuery.error;
  const hasBlockingError = accountsQuery.isError || categoriesQuery.isError;

  const isSaving = createTransactionMutation.isPending || updateTransactionMutation.isPending;

  const handleSave = async () => {
    const amountMinor = parseMoneyInput(amountText, currency);
    if (!isSafeAmountMinor(amountMinor)) {
      setAmountError("El monto debe ser un valor mayor que cero.");
      return;
    }
    setAmountError(undefined);

    if (isTransfer) {
      if (!sourceAccountId || !destinationAccountId) {
        Alert.alert("Error", "Selecciona la cuenta de origen y la de destino.");
        return;
      }
      if (sourceAccountId === destinationAccountId) {
        Alert.alert("Error", "La cuenta de origen y la de destino deben ser distintas.");
        return;
      }
    } else {
      if (!accountId) {
        Alert.alert("Error", type === "income" ? "Selecciona la cuenta destino." : "Selecciona la cuenta origen.");
        return;
      }
      if (!categoryId) {
        Alert.alert("Error", "Selecciona una categoría.");
        return;
      }
    }

    try {
      if (isEditing && transaction) {
        const patch: TransactionUpdateInput = {
          amountMinor,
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
        Alert.alert("Éxito", "Transacción actualizada correctamente");
      } else {
        const input: NewTransactionInput = {
          type,
          amountMinor,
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
        Alert.alert("Éxito", "Transacción registrada correctamente");
      }
      navigation.goBack();
    } catch (error) {
      console.error("Error al guardar la transacción:", error);
      Alert.alert("Error", "No se pudo guardar la transacción. Inténtalo de nuevo.");
    }
  };

  if (hasBlockingError) {
    const { message } = classifyLoadError(loadError);
    return (
      <View style={styles.container}>
        <ErrorState
          message={message}
          onRetry={() => {
            accountsQuery.refetch();
            categoriesQuery.refetch();
          }}
        />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <FlexBox style={styles.formContainer}>
        {isEditing ? (
          <View>
            <Typography.H6.Regular
              styles={{ color: colors.textsAndIcons.inputsLabel, marginBottom: 6 }}
            >
              Tipo
            </Typography.H6.Regular>
            <Typography.H6.Regular>
              {TYPE_OPTIONS.find((option) => option.value === type)?.label}
            </Typography.H6.Regular>
          </View>
        ) : (
          <AppRadio label="Tipo" value={type} onValueChange={(value) => setType(value as TransactionType)} items={TYPE_OPTIONS} />
        )}

        <AppTextInput
          label="Monto"
          placeholder={formatMoney(0, currency)}
          value={amountText}
          type="number"
          onChangeText={handleAmountChange}
          error={!!amountError}
          helperText={amountError}
        />

        {isTransfer ? (
          <>
            <AppSelect
              label="Cuenta origen"
              placeholder={accountsQuery.isLoading ? "Cargando cuentas..." : "Seleccionar"}
              items={accountItems}
              value={sourceAccountId}
              onValueChange={setSourceAccountId}
            />
            {sourceSuggestionLabel && (
              <SuggestionChip
                label={sourceSuggestionLabel}
                onPress={() => setSourceAccountId(recentSuggestion!.sourceAccountId!)}
              />
            )}
            <AppSelect
              label="Cuenta destino"
              placeholder={accountsQuery.isLoading ? "Cargando cuentas..." : "Seleccionar"}
              items={accountItems}
              value={destinationAccountId}
              onValueChange={setDestinationAccountId}
            />
            {destinationSuggestionLabel && (
              <SuggestionChip
                label={destinationSuggestionLabel}
                onPress={() => setDestinationAccountId(recentSuggestion!.destinationAccountId!)}
              />
            )}
          </>
        ) : (
          <>
            <AppSelect
              label={type === "income" ? "Cuenta destino" : "Cuenta origen"}
              placeholder={accountsQuery.isLoading ? "Cargando cuentas..." : "Seleccionar"}
              items={accountItems}
              value={accountId}
              onValueChange={setAccountId}
            />
            {accountSuggestionLabel && (
              <SuggestionChip
                label={accountSuggestionLabel}
                onPress={() => setAccountId(recentSuggestion!.accountId!)}
              />
            )}
            <AppSelect
              label="Categoría"
              placeholder={
                categoriesQuery.isLoading
                  ? "Cargando categorías..."
                  : categoryItems.length === 0
                  ? "No hay categorías todavía"
                  : "Seleccionar"
              }
              items={categoryItems}
              value={categoryId}
              onValueChange={setCategoryId}
            />
            {categorySuggestionLabel && (
              <SuggestionChip
                label={categorySuggestionLabel}
                onPress={() => setCategoryId(recentSuggestion!.categoryId!)}
              />
            )}
          </>
        )}

        <AppDateField
          label="Fecha"
          value={occurredAt}
          onChange={(date) => setOccurredAt((prev) => combineDateKeepingTime(date, prev))}
        />

        {!isTransfer && (
          <AppTextInput
            label="Comercio/pagador (opcional)"
            placeholder="Ejemplo: Éxito"
            value={payee}
            onChangeText={setPayee}
            maxLength={40}
          />
        )}

        {type === "expense" && (
          <AppRadio
            label="Naturaleza (opcional)"
            value={costNature}
            onValueChange={(value) => setCostNature(value as "fixed" | "variable")}
            items={COST_NATURE_OPTIONS}
          />
        )}

        <AppTextInput
          style={styles.textArea}
          label="Nota (opcional)"
          placeholder="Ingresar nota"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={4}
        />

        <AppButton
          title={isSaving ? "Guardando..." : isEditing ? "Guardar cambios" : "Agregar transacción"}
          onPress={handleSave}
          disabled={isSaving}
          variant="contained"
        />
      </FlexBox>
    </ScrollView>
  );
};

const SuggestionChip = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <TouchableOpacity style={styles.suggestionChip} onPress={onPress} accessibilityRole="button">
    <MaterialIcons name="history" size={16} color={colors.primary.main} />
    <Typography.P3.Regular styles={{ color: colors.primary.main }}>
      Usar reciente: {label}
    </Typography.P3.Regular>
  </TouchableOpacity>
);

export default CreateTransactionV2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  content: {
    padding: 24,
    paddingBottom: 50,
  },
  formContainer: {
    gap: 20,
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  suggestionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: -12,
    alignSelf: "flex-start",
  },
});
