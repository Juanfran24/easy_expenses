import React, { useMemo, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import { AppSelect } from "@/src/components/Inputs/AppSelect";
import { AppDateField } from "@/src/components/Inputs/AppDateField";
import AppRadio from "@/src/components/Inputs/AppRadio";
import MultiSelectWithChips from "@/src/components/MultiSelect";
import { ErrorState } from "@/src/components/ErrorState";
import Typography from "@/src/components/Typography";
import { FlexBox } from "@/src/components/FlexBox";
import colors from "@/src/constants/colors";
import { formatMoney, isSafeAmountMinor, parseMoneyInput } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { selectableSpaceCategories } from "@/src/features/categories/spaceCategoryHelpers";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useUserSpaces } from "@/src/features/spaces";
import {
  useCreateBill,
  useCreateBillOccurrence,
  useMaterializeBillOccurrences,
  useUpdateBill,
  useUpdateBillOccurrence,
} from "@/src/features/bills";
import { useReconcileBillOccurrencesOnEdit } from "@/src/features/bills/hooks/useReconcileBillOccurrencesOnEdit";
import { useReconcileBillOccurrenceNotifications } from "@/src/features/bills/hooks/useReconcileBillOccurrenceNotifications";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { RecurrenceEditScope } from "@/src/features/recurrence/recurrenceEngine";
import { deserializeBill, RecurrenceRule } from "@/src/models/Bill";
import { deserializeBillOccurrence } from "@/src/models/BillOccurrence";
import { useStore } from "@/src/store";
import { classifyLoadError, combineDateKeepingTime, Navigation } from "@/src/utils";
import { RootStackParamList } from "@/src/navigation";

type CreateBillV2RouteProp = RouteProp<RootStackParamList, "CreateBillV2">;

const RECURRENCE_OPTIONS = [
  { label: "Ninguna", value: "" },
  { label: "Semanal", value: "weekly" },
  { label: "Mensual", value: "monthly" },
  { label: "Anual", value: "yearly" },
];

const END_OPTIONS = [
  { label: "Nunca", value: "never" },
  { label: "Fecha", value: "date" },
  { label: "Número de ocurrencias", value: "count" },
];

// Convención fijada por el converter (data/firebase/converters/bill.ts):
// `weekday` es `Date.getDay()` (0 = domingo ... 6 = sábado), no ISO-8601.
const WEEKDAY_OPTIONS = [
  { label: "Domingo", value: "0" },
  { label: "Lunes", value: "1" },
  { label: "Martes", value: "2" },
  { label: "Miércoles", value: "3" },
  { label: "Jueves", value: "4" },
  { label: "Viernes", value: "5" },
  { label: "Sábado", value: "6" },
];

const REMINDER_OPTIONS = [
  { label: "El mismo día", value: "0" },
  { label: "1 día antes", value: "1" },
  { label: "3 días antes", value: "3" },
  { label: "5 días antes", value: "5" },
  { label: "7 días antes", value: "7" },
  { label: "10 días antes", value: "10" },
];

const NONE_ACCOUNT = "";

type Frequency = "" | "weekly" | "monthly" | "yearly";
type EndType = "never" | "date" | "count";

const intervalLabel = (frequency: Frequency): string => {
  if (frequency === "weekly") return "Repetir cada (semanas)";
  if (frequency === "monthly") return "Repetir cada (meses)";
  if (frequency === "yearly") return "Repetir cada (años)";
  return "Intervalo";
};

// S-06.4/U-06.2: pantalla o modal dedicado (plan §8.3, anexo §8.5) — crear y
// editar una obligación, separado por completo del listado (S-06.3). Al
// editar, `BillsListV2` pasa el Bill/BillOccurrence completos serializados
// por parámetros de navegación (mismo patrón que CreateTransactionV2/
// TransactionDetailV2, S-05.7) — necesario para que los `useState`
// iniciales lean valores reales desde el primer render; buscarlos por id
// contra useBills()/useBillOccurrences() no sirve porque esas queries
// siguen en vuelo en el primer render y React solo usa el valor inicial de
// useState una vez, en el montaje.
//
// Editar una obligación pagada/omitida NO puede reabrirla: este formulario
// nunca incluye `status` en el patch de la ocurrencia (eso es el batch
// atómico de S-06.5), y además bloquea monto/vencimiento cuando la
// ocurrencia ya no está `scheduled` — no tiene sentido editar la fecha de
// pago de algo que ya ocurrió, y ninguna ficha lo pide.
const CreateBillV2 = () => {
  const navigation = Navigation();
  const route = useRoute<CreateBillV2RouteProp>();
  const editingParams = route.params;
  const isEditing = !!editingParams;
  const editingBill = editingParams ? deserializeBill(editingParams.bill) : undefined;
  const editingOccurrence = editingParams
    ? deserializeBillOccurrence(editingParams.occurrence)
    : undefined;
  const isOccurrenceLocked = !!editingOccurrence && editingOccurrence.status !== "scheduled";

  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { data: userSpaces } = useUserSpaces();
  const activeSpace = userSpaces?.find((entry) => entry.space.id === activeSpaceId)?.space;
  const currency = activeSpace?.baseCurrency ?? "COP";
  const timezone = activeSpace?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);

  const createBillMutation = useCreateBill();
  const updateBillMutation = useUpdateBill();
  const createOccurrenceMutation = useCreateBillOccurrence();
  const updateOccurrenceMutation = useUpdateBillOccurrence();
  const materializeOccurrencesMutation = useMaterializeBillOccurrences();
  const reconcileOccurrencesMutation = useReconcileBillOccurrencesOnEdit(editingBill);
  const reconcileNotificationsMutation = useReconcileBillOccurrenceNotifications();
  const {
    data: notificationPermission,
    requestPermission: requestNotificationPermission,
  } = useNotificationPermission();

  const recurrence = editingBill?.recurrence ?? null;

  const [name, setName] = useState(editingBill?.name ?? "");
  const [amountText, setAmountText] = useState(() =>
    formatMoney(editingOccurrence?.amountMinor ?? editingBill?.defaultAmountMinor ?? 0, currency)
  );
  const [amountError, setAmountError] = useState<string | undefined>();
  const [dueAt, setDueAt] = useState(editingOccurrence?.dueAt ?? new Date());
  const [accountId, setAccountId] = useState(editingBill?.defaultAccountId ?? NONE_ACCOUNT);
  const [categoryId, setCategoryId] = useState(editingBill?.categoryId ?? "");
  const [frequency, setFrequency] = useState<Frequency>(recurrence?.frequency ?? "");
  const [intervalText, setIntervalText] = useState(String(recurrence?.interval ?? 1));
  const [weekday, setWeekday] = useState(
    recurrence?.weekday !== undefined ? String(recurrence.weekday) : ""
  );
  const [dayOfMonth, setDayOfMonth] = useState(
    recurrence?.dayOfMonth !== undefined ? String(recurrence.dayOfMonth) : ""
  );
  const [endType, setEndType] = useState<EndType>(
    recurrence?.count ? "count" : recurrence?.endsAt ? "date" : "never"
  );
  const [endsAt, setEndsAt] = useState<Date | null>(recurrence?.endsAt ?? null);
  const [countText, setCountText] = useState(recurrence?.count ? String(recurrence.count) : "");
  const [reminderOffsets, setReminderOffsets] = useState<string[]>(
    (editingBill?.reminderOffsetsDays ?? []).map(String)
  );
  const [note, setNote] = useState(editingBill?.note ?? "");

  const handleReminderSelectionChange = (values: string[]) => {
    const hadNoReminders = reminderOffsets.length === 0;
    setReminderOffsets(values);
    if (
      hadNoReminders &&
      values.length > 0 &&
      notificationPermission?.status === "undetermined"
    ) {
      Alert.alert(
        "Recibe un aviso a tiempo",
        "Actívalas para que te avisemos antes de que venza esta obligación.",
        [
          { text: "Ahora no", style: "cancel" },
          {
            text: "Activar notificaciones",
            onPress: () => requestNotificationPermission.mutate(),
          },
        ]
      );
    }
  };

  const handleAmountChange = (text: string) => {
    const parsed = parseMoneyInput(text, currency);
    setAmountText(Number.isNaN(parsed) ? "" : formatMoney(parsed, currency));
    setAmountError(undefined);
  };

  const accountItems = useMemo(
    () => [
      { label: "Sin cuenta predeterminada", value: NONE_ACCOUNT },
      ...selectableAccounts(accounts, accountId ? [accountId] : []).map((account) => ({
        label: account.name,
        value: account.id,
      })),
    ],
    [accounts, accountId]
  );
  const categoryItems = useMemo(
    () =>
      selectableSpaceCategories(categories, "expense", categoryId ? [categoryId] : []).map(
        (category) => ({ label: category.name, value: category.id })
      ),
    [categories, categoryId]
  );

  const loadError = accountsQuery.error ?? categoriesQuery.error;
  const hasBlockingError = accountsQuery.isError || categoriesQuery.isError;

  const isSaving =
    createBillMutation.isPending ||
    updateBillMutation.isPending ||
    createOccurrenceMutation.isPending ||
    updateOccurrenceMutation.isPending ||
    reconcileNotificationsMutation.isPending ||
    reconcileOccurrencesMutation.isPending ||
    materializeOccurrencesMutation.isPending;

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "El nombre de la obligación es obligatorio.");
      return;
    }
    const amountMinor = parseMoneyInput(amountText, currency);
    if (!isSafeAmountMinor(amountMinor)) {
      setAmountError("El monto debe ser un valor mayor que cero.");
      return;
    }
    setAmountError(undefined);
    if (!categoryId) {
      Alert.alert("Error", "Selecciona una categoría de gasto.");
      return;
    }
    if (frequency === "weekly" && weekday === "") {
      Alert.alert("Error", "Selecciona el día de la semana de la repetición.");
      return;
    }
    if (frequency === "monthly" && !dayOfMonth) {
      Alert.alert("Error", "Indica el día del mes de la repetición.");
      return;
    }
    const interval = parseInt(intervalText, 10);
    if (frequency !== "" && (!Number.isInteger(interval) || interval < 1)) {
      Alert.alert("Error", "El intervalo de repetición debe ser un número entero mayor que cero.");
      return;
    }
    if (frequency !== "" && endType === "date" && !endsAt) {
      Alert.alert("Error", "Selecciona la fecha de fin de la repetición.");
      return;
    }
    const count = parseInt(countText, 10);
    if (frequency !== "" && endType === "count" && (!Number.isInteger(count) || count < 1)) {
      Alert.alert("Error", "El número de ocurrencias debe ser un entero mayor que cero.");
      return;
    }

    const newRecurrence: RecurrenceRule | null =
      frequency === ""
        ? null
        : {
            frequency,
            interval,
            weekday: frequency === "weekly" ? Number(weekday) : undefined,
            dayOfMonth: frequency === "monthly" ? Number(dayOfMonth) : undefined,
            startsAt: dueAt,
            endsAt: endType === "date" ? endsAt : null,
            count: endType === "count" ? count : null,
          };

    const proceedSave = async (scope?: RecurrenceEditScope) => {
      try {
        if (isEditing && editingBill && editingOccurrence) {
          await updateBillMutation.mutateAsync({
            billId: editingBill.id,
            patch: {
              name: name.trim(),
              defaultAmountMinor: amountMinor,
              categoryId,
              defaultAccountId: accountId || null,
              recurrence: newRecurrence,
              reminderOffsetsDays: reminderOffsets.map(Number),
              note: note.trim() || undefined,
            },
          });
          if (!isOccurrenceLocked) {
            await updateOccurrenceMutation.mutateAsync({
              occurrenceId: editingOccurrence.id,
              patch: { dueAt, amountMinor },
            });
            await reconcileNotificationsMutation.mutateAsync({
              bill: {
                ...editingBill,
                name: name.trim(),
                reminderOffsetsDays: reminderOffsets.map(Number),
              },
              occurrence: {
                ...editingOccurrence,
                dueAt,
                amountMinor,
                status: editingOccurrence.status,
              },
            });
          }
          if (scope && newRecurrence) {
            await reconcileOccurrencesMutation.mutateAsync({
              newRecurrence,
              scope,
              excludeOccurrenceId: editingOccurrence.id,
            });
          }
          // S-07.1 (plan §8.4): "materializa... al crear/editar." Tras
          // reconciliar, rellena los huecos de la serie nueva dentro del
          // horizonte de 90 días.
          if (newRecurrence) {
            await materializeOccurrencesMutation.mutateAsync({
              ...editingBill,
              name: name.trim(),
              defaultAmountMinor: amountMinor,
              categoryId,
              defaultAccountId: accountId || null,
              recurrence: newRecurrence,
              reminderOffsetsDays: reminderOffsets.map(Number),
              note: note.trim() || undefined,
            });
          }
          Alert.alert("Éxito", "Obligación actualizada correctamente.");
        } else {
          const newBill = await createBillMutation.mutateAsync({
            name: name.trim(),
            defaultAmountMinor: amountMinor,
            currency,
            categoryId,
            defaultAccountId: accountId || null,
            recurrence: newRecurrence,
            reminderOffsetsDays: reminderOffsets.map(Number),
            timezone,
            note: note.trim() || undefined,
          });
          const newOccurrence = await createOccurrenceMutation.mutateAsync({
            billId: newBill.id,
            dueAt,
            amountMinor,
          });
          await reconcileNotificationsMutation.mutateAsync({
            bill: { ...newBill, reminderOffsetsDays: reminderOffsets.map(Number) },
            occurrence: newOccurrence,
          });
          if (newRecurrence) {
            await materializeOccurrencesMutation.mutateAsync(newBill);
          }
          Alert.alert("Éxito", "Obligación creada correctamente.");
        }
        navigation.goBack();
      } catch (error) {
        console.error("Error al guardar la obligación:", error);
        Alert.alert("Error", "No se pudo guardar la obligación. Inténtalo de nuevo.");
      }
    };

    const previousRecurrence = editingBill?.recurrence;
    const recurrencePatternChanged =
      isEditing &&
      previousRecurrence !== null &&
      previousRecurrence !== undefined &&
      newRecurrence !== null &&
      (previousRecurrence.frequency !== newRecurrence.frequency ||
        previousRecurrence.interval !== newRecurrence.interval ||
        previousRecurrence.weekday !== newRecurrence.weekday ||
        previousRecurrence.dayOfMonth !== newRecurrence.dayOfMonth ||
        previousRecurrence.endsAt?.getTime() !== newRecurrence.endsAt?.getTime() ||
        previousRecurrence.count !== newRecurrence.count);

    if (recurrencePatternChanged) {
      Alert.alert(
        "¿Cómo aplicar el cambio?",
        "La obligación ya tiene ocurrencias futuras generadas. ¿La nueva repetición debe aplicar solo a partir de las próximas, o también a la que sigue?",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Solo futuras", onPress: () => void proceedSave("onlyFuture") },
          { text: "También la próxima", onPress: () => void proceedSave("alsoNext") },
        ]
      );
      return;
    }

    await proceedSave();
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
        <AppTextInput
          label="Nombre"
          placeholder="Ejemplo: Arriendo"
          value={name}
          onChangeText={setName}
          maxLength={40}
        />

        <AppTextInput
          label="Monto"
          placeholder={formatMoney(0, currency)}
          value={amountText}
          type="number"
          disabled={isOccurrenceLocked}
          onChangeText={handleAmountChange}
          error={!!amountError}
          helperText={amountError}
        />

        {isOccurrenceLocked ? (
          <View>
            <Typography.H6.Regular
              styles={{ color: colors.textsAndIcons.inputsLabel, marginBottom: 6 }}
            >
              Fecha de vencimiento
            </Typography.H6.Regular>
            <Typography.H6.Regular>
              {new Intl.DateTimeFormat("es-CO", {
                timeZone: timezone,
                dateStyle: "long",
                timeStyle: "short",
              }).format(dueAt)}
            </Typography.H6.Regular>
          </View>
        ) : (
          <AppDateField
            label="Fecha de vencimiento"
            value={dueAt}
            onChange={(date) => setDueAt((prev) => combineDateKeepingTime(date, prev))}
          />
        )}

        <AppSelect
          label="Cuenta predeterminada (opcional)"
          placeholder={accountsQuery.isLoading ? "Cargando cuentas..." : "Seleccionar"}
          items={accountItems}
          value={accountId}
          onValueChange={setAccountId}
        />

        <AppSelect
          label="Categoría de gasto"
          placeholder={
            categoriesQuery.isLoading
              ? "Cargando categorías..."
              : categoryItems.length === 0
              ? "No hay categorías de gasto todavía"
              : "Seleccionar"
          }
          items={categoryItems}
          value={categoryId}
          onValueChange={setCategoryId}
        />

        <AppRadio
          label="Repetición"
          value={frequency}
          onValueChange={(value) => setFrequency(value as Frequency)}
          items={RECURRENCE_OPTIONS}
        />

        {frequency !== "" && (
          <>
            <AppTextInput
              label={intervalLabel(frequency)}
              placeholder="1"
              value={intervalText}
              type="number"
              onChangeText={setIntervalText}
            />

            {frequency === "weekly" && (
              <AppSelect
                label="Día de la semana"
                placeholder="Seleccionar"
                items={WEEKDAY_OPTIONS}
                value={weekday}
                onValueChange={setWeekday}
              />
            )}

            {frequency === "monthly" && (
              <AppTextInput
                label="Día del mes"
                placeholder="1-31"
                value={dayOfMonth}
                type="number"
                onChangeText={setDayOfMonth}
              />
            )}

            <AppRadio
              label="Fin"
              value={endType}
              onValueChange={(value) => setEndType(value as EndType)}
              items={END_OPTIONS}
            />

            {endType === "date" && (
              <AppDateField
                label="Fecha de fin"
                value={endsAt}
                onChange={(date) => setEndsAt(date)}
              />
            )}

            {endType === "count" && (
              <AppTextInput
                label="Número de ocurrencias"
                placeholder="Ejemplo: 12"
                value={countText}
                type="number"
                onChangeText={setCountText}
              />
            )}
          </>
        )}

        <MultiSelectWithChips
          label="Recordatorios (opcional)"
          options={REMINDER_OPTIONS}
          selectedValues={reminderOffsets}
          onSelectionChange={handleReminderSelectionChange}
        />
        {reminderOffsets.length > 0 && notificationPermission?.status === "denied" ? (
          <View style={styles.reminderPermissionHint}>
            <Typography.Caption styles={{ color: colors.textsAndIcons.dark }}>
              Las notificaciones están desactivadas. Actívalas en Ajustes para recibir este recordatorio.
            </Typography.Caption>
            <AppButton
              variant="text"
              title="Abrir Ajustes"
              nameIcon="settings"
              onPress={() => Linking.openSettings()}
            />
          </View>
        ) : null}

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
          title={isSaving ? "Guardando..." : isEditing ? "Guardar cambios" : "Agregar obligación"}
          onPress={handleSave}
          loading={isSaving}
          variant="primary"
        />
      </FlexBox>
    </ScrollView>
  );
};

export default CreateBillV2;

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
  reminderPermissionHint: {
    gap: 4,
  },
});
