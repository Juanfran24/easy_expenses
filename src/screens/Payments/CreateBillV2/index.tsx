import React, { useMemo, useRef, useState } from "react";
import { formatDay } from "@/src/utils/dateFormat";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Linking, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import { AmountField } from "@/src/components/AmountField";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { SelectField } from "@/src/components/SelectField";
import { DateTimeField } from "@/src/components/DateTimeField";
import MultiSelectWithChips from "@/src/components/MultiSelect";
import { ErrorState } from "@/src/components/ErrorState";
import Typography from "@/src/components/Typography";
import { PlanFormGroup, PlanningForm } from "@/src/components/PlanningForm";
import { darkTheme } from "@/src/shared/theme/semantic";
import { isSafeAmountMinor } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { CategoryField } from "@/src/features/categories/CategoryField";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { useUserSpaces } from "@/src/features/spaces";
import {
  ArchivedBillReferenceError,
  summarizeStopRepeating,
  useCreateBill,
  useMaterializeBillOccurrences,
  useStopRepeatingBill,
  useUpdateBill,
  useUpdateBillOccurrence,
} from "@/src/features/bills";
import { useReconcileBillOccurrencesOnEdit } from "@/src/features/bills/hooks/useReconcileBillOccurrencesOnEdit";
import { useHouseholdBillCommand } from "@/src/features/bills/hooks/useHouseholdBillCommand";
import { syncSavedHouseholdBill } from "@/src/features/bills/hooks/useHouseholdBillSync";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { confirmCommand, onLateWrite, UnconfirmedWriteError, type WriteAttempt } from "@/src/data/firebase/documentAccess";
import type { HouseholdBillCommand } from "@/src/data/firebase/repositories/householdBillsRepository";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { useReconcileBillOccurrenceNotifications } from "@/src/features/bills/hooks/useReconcileBillOccurrenceNotifications";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { planBillOccurrenceReminders, REMINDER_HOUR_TEXT } from "@/src/features/notifications/billReminderContent";
import { continueRecurrence, restartRecurrence, startsNewSeries } from "@/src/features/recurrence/continueRecurrence";
import { RecurrenceEditScope } from "@/src/features/recurrence/recurrenceEngine";
import { Bill, deserializeBill, RecurrenceRule } from "@/src/models/Bill";
import { BillOccurrence, deserializeBillOccurrence } from "@/src/models/BillOccurrence";
import { useStore } from "@/src/store";
import { classifyLoadError, combineDateKeepingTime, Navigation } from "@/src/utils";
import { RootStackParamList } from "@/src/navigation";
import { canWritePlan, usePlanWriteGuard } from "../planAccess";
import { civilComponentsInTimeZone, combineDateAndTimeInZone } from "../../../../functions/recurrenceCalendar";

type CreateBillV2RouteProp = RouteProp<RootStackParamList, "CreateBillV2">;

const RECURRENCE_OPTIONS = [
  { label: "No", value: "" },
  { label: "Cada semana", value: "weekly" },
  { label: "Cada mes", value: "monthly" },
  { label: "Cada año", value: "yearly" },
  { label: "Otra frecuencia", value: "other" },
];

const UNIT_OPTIONS = [
  { label: "Semanas", value: "weekly" },
  { label: "Meses", value: "monthly" },
  { label: "Años", value: "yearly" },
];

const END_OPTIONS = [
  { label: "Sin fecha de fin", value: "never" },
  { label: "Hasta una fecha", value: "date" },
  { label: "Después de varios pagos", value: "count" },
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
type RecurrenceErrors = { interval?: string; dayOfMonth?: string; count?: string };

// `parseInt` y `Number` aceptarían «2 meses» o «1.5».
const parseWhole = (text: string, max = Number.MAX_SAFE_INTEGER): number | null => {
  const value = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return value >= 1 && value <= max ? value : null;
};

// El mensaje del servidor puede venir en inglés o hablar de ciclos y cuotas.
const SERVER_FAILURES: Record<string, string> = {
  "functions/already-exists": "Ya hay un pago de esta repetición en esa fecha. Elige otra.",
  "functions/failed-precondition": "Algo cambió mientras tanto. Vuelve a Pagos, actualiza la lista e inténtalo de nuevo.",
  "functions/permission-denied": "Ya no puedes cambiar los pagos de este espacio.",
};
const saveFailure = (error: unknown): string => {
  const code = error instanceof Error && "code" in error ? String(error.code) : "";
  // Dice qué dato cambiar, por ejemplo una cuenta archivada.
  if (error instanceof ArchivedBillReferenceError
    || (error instanceof Error && code === "functions/invalid-argument")) return error.message;
  return SERVER_FAILURES[code] ?? "Revisa tu conexión e inténtalo de nuevo. Tus datos siguen aquí.";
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
  const { user } = useAuth();
  const [originSpace] = useState(activeSpaceId);
  const { data: userSpaces } = useUserSpaces();
  const membership = userSpaces?.find((entry) => entry.space.id === activeSpaceId);
  const activeSpace = membership?.space;
  const household = activeSpace?.type === "household";
  const canWrite = !!activeSpace && activeSpaceId === originSpace && canWritePlan(membership?.role);
  const beginHouseholdWrite = usePlanWriteGuard(activeSpaceId, household && canWrite);
  const householdCommand = useHouseholdBillCommand();
  const queryClient = useQueryClient();
  const money = useMoneyFormat();
  const refreshBills = (spaceId: string) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.bills(spaceId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.billOccurrences(spaceId) });
  };
  const sent = useRef<{ content: string; response: ReturnType<typeof householdCommand> } | null>(null);
  const sendHousehold = async (spaceId: string, command: HouseholdBillCommand) => {
    const content = JSON.stringify(command);
    // Un envío que no respondió a tiempo pudo guardarse después: crear otra vez duplicaría el pago.
    const earlier = sent.current && (sent.current.content === content || command.action === "create") ? sent.current : null;
    const current = earlier ?? { content, response: householdCommand(spaceId, command) };
    sent.current = current;
    const forget = () => { if (sent.current === current) sent.current = null; };
    current.response.catch(forget);
    const result = await confirmCommand(current.response);
    forget();
    return current.content === content ? result : { ...result, recovered: true };
  };
  const householdSave = useMutation({
    mutationFn: async ({ uid, spaceId, command, stillAllowed }: {
      uid: string; spaceId: string; command: Extract<HouseholdBillCommand, { bill: unknown }>;
      stillAllowed: () => boolean;
    }) => {
      const { billId, recovered } = await sendHousehold(spaceId, command);
      if (!billId || !stillAllowed()) return { recovered, synchronizationFailed: false };
      try {
        await syncSavedHouseholdBill(uid, spaceId, billId, !!recovered || !!command.bill.recurrence, stillAllowed);
        return { recovered, synchronizationFailed: false };
      } catch {
        return { recovered, synchronizationFailed: true };
      }
    },
    onSuccess: (_, { spaceId }) => refreshBills(spaceId),
    onError: (error, { spaceId }) => onLateWrite(error, () => refreshBills(spaceId)),
  });
  const currency = activeSpace?.baseCurrency ?? "COP";
  const timezone = activeSpace?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);

  const createBillMutation = useCreateBill();
  const updateBillMutation = useUpdateBill();
  const updateOccurrenceMutation = useUpdateBillOccurrence();
  const materializeOccurrencesMutation = useMaterializeBillOccurrences();
  const reconcileOccurrencesMutation = useReconcileBillOccurrencesOnEdit(editingBill);
  const reconcileNotificationsMutation = useReconcileBillOccurrenceNotifications();
  const stopRepeatingMutation = useStopRepeatingBill();
  const attempt = useRef<WriteAttempt>({});
  const {
    data: notificationPermission,
    requestPermission: requestNotificationPermission,
  } = useNotificationPermission();
  // En Android el estado es "denied" incluso sin haber preguntado nunca; solo canAskAgain dice si aún se puede.
  const canRequestNotifications =
    notificationPermission?.status !== "granted" && !!notificationPermission?.canAskAgain;

  const recurrence = editingBill?.recurrence ?? null;

  const [name, setName] = useState(editingBill?.name ?? "");
  const [amountMinor, setAmountMinor] = useState<number | null>(
    editingOccurrence?.amountMinor ?? editingBill?.defaultAmountMinor ?? null,
  );
  const [amountError, setAmountError] = useState<string | undefined>();
  const [dueAt, setDueAt] = useState(editingOccurrence?.dueAt ?? new Date());
  const [accountId, setAccountId] = useState(editingBill?.defaultAccountId ?? NONE_ACCOUNT);
  const [categoryId, setCategoryId] = useState(editingBill?.categoryId ?? "");
  const [frequency, setFrequency] = useState<Frequency>(recurrence?.frequency ?? "");
  const [intervalText, setIntervalText] = useState(String(recurrence?.interval ?? 1));
  const [otherFrequency, setOtherFrequency] = useState((recurrence?.interval ?? 1) !== 1);
  const chooseFrequency = (value: string) => {
    const other = value === "other";
    if (other && otherFrequency) return;
    setOtherFrequency(other);
    setIntervalText(other ? "2" : "1");
    setFrequency(other ? frequency || "monthly" : value as Frequency);
    setRecurrenceErrors((current) => ({ ...current, interval: undefined }));
  };
  // Sin un día guardado o elegido a mano, la repetición sigue el de «¿Cuándo vence?», tal como se ve en ese campo.
  const [chosenWeekday, setWeekday] = useState<string | null>(recurrence?.weekday?.toString() ?? null);
  const [chosenDayOfMonth, setDayOfMonth] = useState<string | null>(recurrence?.dayOfMonth?.toString() ?? null);
  const due = civilComponentsInTimeZone(dueAt, household ? timezone : Intl.DateTimeFormat().resolvedOptions().timeZone);
  const weekday = chosenWeekday ?? String(new Date(Date.UTC(due.year, due.month, due.day)).getUTCDay());
  const dayOfMonth = chosenDayOfMonth ?? String(due.day);
  const [endType, setEndType] = useState<EndType>(
    recurrence?.count ? "count" : recurrence?.endsAt ? "date" : "never"
  );
  const [endsAt, setEndsAt] = useState<Date | null>(recurrence?.endsAt ?? null);
  const [countText, setCountText] = useState(recurrence?.count ? String(recurrence.count) : "");
  const [reminderOffsets, setReminderOffsets] = useState<string[]>(
    (editingBill?.reminderOffsetsDays ?? []).map(String)
  );
  const [recurrenceErrors, setRecurrenceErrors] = useState<RecurrenceErrors>({});
  const [note, setNote] = useState(editingBill?.note ?? "");
  const discard = useDiscardChanges(navigation, [
    name, amountMinor, dueAt, accountId, categoryId, frequency, intervalText, chosenWeekday,
    chosenDayOfMonth, endType, endsAt, countText, reminderOffsets, note,
  ]);
  const notifySuccess = useSuccessNotice();

  const [openedAt] = useState(() => new Date());
  const reminderHint = () => {
    const upcoming = planBillOccurrenceReminders(
      { reminderOffsetsDays: reminderOffsets.map(Number), timezone: editingBill?.timezone ?? timezone }, { dueAt }, openedAt,
    ).map(({ offsetDays }) => String(offsetDays));
    const missed = isOccurrenceLocked ? [] : REMINDER_OPTIONS
      .filter(({ value }) => reminderOffsets.includes(value) && !upcoming.includes(value))
      .map(({ label }) => `«${label}»`);
    if (missed.length === 0) return `Te avisaremos a las ${REMINDER_HOUR_TEXT}`;
    const late = `Avisamos a las ${REMINDER_HOUR_TEXT} Para este pago ya pasó la hora de ${missed.join(", ")}`;
    return frequency === "" ? `${late}.` : `${late}; desde el siguiente sí te avisaremos.`;
  };

  const handleReminderSelectionChange = (values: string[]) => {
    const hadNoReminders = reminderOffsets.length === 0;
    setReminderOffsets(values);
    if (
      hadNoReminders &&
      values.length > 0 &&
      canRequestNotifications
    ) {
      AppDialog.alert(
        "Recibe un aviso a tiempo",
        "Activa las notificaciones y te avisaremos antes de que venza este pago.",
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

  const handleAmountChange = (value: number | null) => {
    setAmountMinor(value);
    setAmountError(undefined);
  };

  const editRecurrenceNumber = (field: keyof RecurrenceErrors, setText: (text: string) => void) => (text: string) => {
    setText(text);
    setRecurrenceErrors((current) => ({ ...current, [field]: undefined }));
  };

  const accountItems = useMemo(
    () => [
      { label: "Sin cuenta", value: NONE_ACCOUNT },
      ...selectableAccounts(accounts, accountId ? [accountId] : []).map((account) => ({
        label: account.name,
        value: account.id,
      })),
    ],
    [accounts, accountId]
  );

  const loadError = accountsQuery.error ?? categoriesQuery.error;
  // Si ya hubo datos, un fallo al actualizarlos no debe borrar lo que la persona está escribiendo.
  const hasBlockingError = accountsQuery.isLoadingError || categoriesQuery.isLoadingError;

  const isSaving =
    householdSave.isPending ||
    createBillMutation.isPending ||
    updateBillMutation.isPending ||
    updateOccurrenceMutation.isPending ||
    reconcileNotificationsMutation.isPending ||
    reconcileOccurrencesMutation.isPending ||
    stopRepeatingMutation.isPending ||
    materializeOccurrencesMutation.isPending;

  // El pago ya está guardado: lo que falle aquí se completa al abrir la app.
  const completeSaved = async (bill: Bill, occurrence: BillOccurrence | null) => {
    if (occurrence) {
      await reconcileNotificationsMutation.mutateAsync({ bill, occurrence })
        .catch((error: unknown) => console.error("No se pudieron programar los recordatorios:", error));
    }
    if (bill.recurrence) {
      await materializeOccurrencesMutation.mutateAsync(bill)
        .catch((error: unknown) => console.error("No se pudieron generar las cuotas siguientes:", error));
    }
  };

  const handleSave = async () => {
    const stillAllowed = household ? beginHouseholdWrite() : null;
    if (!canWrite || isSaving || (household && !stillAllowed)) return;
    if (!name.trim()) {
      AppDialog.alert("Revisa los datos", "Escribe un nombre para el pago.");
      return;
    }
    if (amountMinor === null || !isSafeAmountMinor(amountMinor)) {
      setAmountError("Escribe un monto mayor que cero.");
      return;
    }
    setAmountError(undefined);
    if (!categoryId) {
      AppDialog.alert("Revisa los datos", "Elige una categoría.");
      return;
    }
    const interval = parseWhole(intervalText, 365);
    const day = parseWhole(dayOfMonth, 31);
    const count = parseWhole(countText);
    const numberErrors: RecurrenceErrors = frequency === "" ? {} : {
      ...(interval === null && { interval: "Escribe un número entero del 1 al 365." }),
      ...(frequency === "monthly" && day === null && { dayOfMonth: "Escribe un día del 1 al 31." }),
      ...(endType === "count" && count === null && { count: "Escribe cuántos pagos serán. Por ejemplo, 12." }),
    };
    setRecurrenceErrors(numberErrors);
    if (Object.keys(numberErrors).length > 0) return;
    if (frequency !== "" && endType === "date" && !endsAt) {
      AppDialog.alert("Revisa los datos", "Elige la fecha de fin.");
      return;
    }

    const newRecurrence: RecurrenceRule | null =
      frequency === "" || interval === null
        ? null
        : {
            frequency,
            interval,
            weekday: frequency === "weekly" ? Number(weekday) : undefined,
            dayOfMonth: frequency === "monthly" && day !== null ? day : undefined,
            startsAt: dueAt,
            endsAt: endType === "date" ? endsAt : null,
            count: endType === "count" ? count : null,
          };

    const previousRecurrence = editingBill?.recurrence;
    const removingRecurrence = !!previousRecurrence && !newRecurrence;
    const newSeries = !!previousRecurrence && !!newRecurrence && startsNewSeries(previousRecurrence, newRecurrence);
    const continued = newRecurrence && editingBill && editingOccurrence
      ? continueRecurrence({
        previous: previousRecurrence, next: newRecurrence, occurrence: editingOccurrence, timezone: editingBill.timezone,
      })
      : newRecurrence;
    // En un espacio compartido, la cuota editada pasa a ser la primera de la serie nueva.
    const startsHere = (newSeries || (!previousRecurrence && !!newRecurrence)) && !isOccurrenceLocked
      && continued?.startsAt.getTime() === dueAt.getTime();

    const proceedSave = async (scope?: RecurrenceEditScope, fromThisDate = false) => {
      const recurrence = fromThisDate && newRecurrence && editingBill && editingOccurrence
        ? restartRecurrence(previousRecurrence, newRecurrence, editingOccurrence.dueAt, editingBill.timezone)
        : continued;
      let synchronizationFailed = false;
      // Editar en Personal son varias escrituras: si una falla, las demás no se envían solas al volver la conexión.
      let halfSaved = false;
      try {
        if (household) {
          if (!activeSpaceId || !user?.uid || !stillAllowed?.()) return;
          const bill = {
            name: name.trim(), defaultAmountMinor: amountMinor, categoryId,
            defaultAccountId: accountId || null,
            reminderOffsetsDays: reminderOffsets.map(Number), note: note.trim() || undefined,
            recurrence: recurrence ? {
              ...recurrence, startsAt: recurrence.startsAt.toISOString(),
              endsAt: recurrence.endsAt?.toISOString() ?? null,
            } : null,
          };
          const command = editingBill && editingOccurrence
            ? {
              action: "edit" as const, billId: editingBill.id, occurrenceId: editingOccurrence.id,
              expectedRevision: editingBill.householdRevision ?? 0, expectedStatus: editingOccurrence.status,
              dueAt: dueAt.toISOString(), bill, scope, reanchor: fromThisDate || startsHere,
            }
            : { action: "create" as const, dueAt: dueAt.toISOString(), bill };
          const result = await householdSave.mutateAsync({
            uid: user.uid, spaceId: activeSpaceId, command, stillAllowed,
          });
          if (!stillAllowed()) return;
          if (result.recovered) {
            AppDialog.alert(
              "Se guardó el pago que enviaste antes",
              "Los datos que ves ahora todavía no se guardan. Para corregir ese pago, ábrelo en Pagos. Para crear otro con estos datos, toca «Crear pago programado».",
            );
            return;
          }
          synchronizationFailed = result.synchronizationFailed;
        } else if (isEditing && editingBill && editingOccurrence) {
          await updateBillMutation.mutateAsync({
            billId: editingBill.id,
            patch: {
              name: name.trim(),
              defaultAmountMinor: amountMinor,
              categoryId,
              defaultAccountId: accountId || null,
              // Se quita más abajo, junto con las cuotas futuras, en una sola operación.
              recurrence: removingRecurrence ? undefined : recurrence,
              reminderOffsetsDays: reminderOffsets.map(Number),
              note: note.trim() || null,
            },
          }).catch((error: unknown) => {
            halfSaved = error instanceof UnconfirmedWriteError;
            throw error;
          });
          halfSaved = true;
          if (!isOccurrenceLocked) {
            await updateOccurrenceMutation.mutateAsync({
              occurrenceId: editingOccurrence.id,
              patch: { dueAt, amountMinor, series: { recurrence, timezone: editingBill.timezone } },
            });
          }
          if (scope && removingRecurrence) {
            await stopRepeatingMutation.mutateAsync({
              bill: editingBill,
              // El diálogo no pregunta por lo que vence hoy o antes.
              due: "keep",
              edited: { occurrenceId: editingOccurrence.id, scope },
            });
          }
          if (scope && recurrence) {
            await reconcileOccurrencesMutation.mutateAsync({
              newRecurrence: recurrence,
              scope,
              excludeOccurrenceId: editingOccurrence.id,
            });
          }
          // S-07.1 (plan §8.4): "materializa... al crear/editar." Tras
          // reconciliar, rellena los huecos de la serie nueva dentro del
          // horizonte de 90 días.
          await completeSaved({
            ...editingBill,
            name: name.trim(),
            defaultAmountMinor: amountMinor,
            categoryId,
            defaultAccountId: accountId || null,
            recurrence,
            reminderOffsetsDays: reminderOffsets.map(Number),
            note: note.trim() || undefined,
          }, isOccurrenceLocked ? null : { ...editingOccurrence, dueAt, amountMinor });
        } else {
          const saved = await createBillMutation.mutateAsync({
            bill: {
              name: name.trim(),
              defaultAmountMinor: amountMinor,
              currency,
              categoryId,
              defaultAccountId: accountId || null,
              recurrence,
              reminderOffsetsDays: reminderOffsets.map(Number),
              timezone,
              note: note.trim() || undefined,
            },
            dueAt,
            attempt: attempt.current,
          });
          await completeSaved(saved.bill, saved.occurrence);
        }
        notifySuccess(synchronizationFailed
          ? "Pago guardado. Abre Pagos con internet para terminar de actualizarlo."
          : isEditing ? "Pago programado actualizado" : "Pago programado creado");
        discard.leaveAfterSave(() => navigation.goBack());
      } catch (error) {
        if (household && !stillAllowed?.()) return;
        console.error("Error al guardar la obligación:", error);
        if (halfSaved) {
          AppDialog.alert(
            "El cambio quedó a medias",
            "Sigue en esta pantalla y toca «Guardar cambios» otra vez cuando tengas conexión. Si sales ahora, el pago puede quedar con datos viejos o repetido.",
          );
          return;
        }
        if (error instanceof UnconfirmedWriteError) {
          AppDialog.alert("Cambio sin confirmar", error.message);
          return;
        }
        AppDialog.alert("No se guardó el pago", saveFailure(error));
      }
    };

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

    // En Personal solo se pregunta cuando la fecha de comienzo decide las siguientes.
    const startMatters = !!previousRecurrence && !!newRecurrence
      && (household || newRecurrence.frequency === "yearly" || newRecurrence.interval > 1);
    const chooseAnchor = startMatters && !newSeries && !!editingOccurrence && !isOccurrenceLocked
      && editingOccurrence.dueAt.getTime() !== dueAt.getTime();
    const saveWithScope = (scope?: RecurrenceEditScope) => {
      if (!chooseAnchor) return proceedSave(scope);
      AppDialog.alert(
        "¿Desde cuándo se repite?",
        "Puedes mantener las fechas que ya tenía o empezar a contar desde la fecha de este pago.",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Mantener las fechas", onPress: () => void proceedSave(scope) },
          { text: "Empezar desde esta fecha", onPress: () => void proceedSave(scope ?? "alsoNext", true) },
        ],
      );
    };

    const describeStillPending = () => {
      if (!editingBill || !editingOccurrence || !activeSpaceId) return "";
      const now = new Date();
      const others = (queryClient.getQueryData<BillOccurrence[]>(queryKeys.billOccurrences(activeSpaceId)) ?? [])
        .filter(({ id }) => id !== editingOccurrence.id);
      const { due, dueTotalMinor } = summarizeStopRepeating(
        editingBill, [...others, { ...editingOccurrence, dueAt, amountMinor }], now, editingBill.timezone,
      );
      if (due.length === 0) return "";
      const total = money(dueTotalMinor, currency);
      return due.length === 1
        ? `\n\nTienes un pago de ${total} que vence hoy o ya venció. Sigue pendiente.`
        : `\n\nTienes ${due.length} pagos por ${total} que vencen hoy o ya vencieron. Siguen pendientes.`;
    };

    if (recurrencePatternChanged || removingRecurrence) {
      AppDialog.alert(
        "¿Cómo aplicar el cambio?",
        removingRecurrence
          ? `Ya no se repetirá. ¿Qué hacemos con el pago siguiente?${describeStillPending()}`
          : "¿El cambio aplica también al pago siguiente?",
        [
          { text: "Cancelar", style: "cancel" },
          { text: removingRecurrence ? "Conservarlo" : "Dejar el siguiente igual", onPress: () => void saveWithScope("onlyFuture") },
          { text: removingRecurrence ? "Omitirlo también" : "Cambiar también el siguiente", onPress: () => void saveWithScope("alsoNext") },
        ]
      );
      return;
    }

    await saveWithScope();
  };

  const title = isEditing ? "Editar pago programado" : "Nuevo pago programado";
  const onBack = () => navigation.goBack();
  if (membership && !canWrite) {
    return (
      <PlanningForm title="Detalle del pago programado" description="Solo puedes consultarlo." onBack={onBack}>
        {editingBill ? <Typography.BodyMedium>{editingBill.name}</Typography.BodyMedium> : null}
      </PlanningForm>
    );
  }

  if (hasBlockingError) {
    const { message } = classifyLoadError(loadError);
    return (
      <PlanningForm title={title} description="Completa los datos del pago programado." onBack={onBack}>
        {discard.dialog}
        <ErrorState
          message={message}
          onRetry={() => {
            accountsQuery.refetch();
            categoriesQuery.refetch();
          }}
        />
      </PlanningForm>
    );
  }

  return (
    <PlanningForm
      title={title}
      description="Organiza cuánto debes pagar y cuándo vence."
      onBack={onBack}
      amountError={amountError}
      amount={
        <AmountField
          label="Monto"
          amountMinor={amountMinor}
          currency={currency}
          disabled={isOccurrenceLocked}
          onChangeAmount={handleAmountChange}
          errorText={amountError}
          appearance="hero"
        />
      }
      submit={
        <AppButton
          title={isSaving ? "Guardando…" : isEditing ? "Guardar cambios" : "Crear pago programado"}
          onPress={handleSave}
          loading={isSaving}
          variant="primary"
        />
      }
    >
      {discard.dialog}
      <PlanFormGroup title="Datos del pago">
        <TextField
          label="Nombre"
          placeholder="Ejemplo: Arriendo"
          value={name}
          onChangeText={setName}
          maxLength={40}
        />

        {isOccurrenceLocked ? (
          <View>
            <Typography.H6.Regular
              styles={{ color: darkTheme.colors.textSecondary, marginBottom: 6 }}
            >
              ¿Cuándo vence?
            </Typography.H6.Regular>
            <Typography.H6.Regular>
              {formatDay(dueAt, timezone)}
            </Typography.H6.Regular>
          </View>
        ) : (
          <DateTimeField
            label="¿Cuándo vence?"
            value={dueAt}
            timezone={household ? timezone : undefined}
            onChange={(date) => setDueAt((prev) => household
              ? combineDateAndTimeInZone(date, prev, timezone)
              : combineDateKeepingTime(date, prev))}
          />
        )}

        <SelectField
          label="Cuenta con la que pagas (opcional)"
          placeholder={accountsQuery.isLoading ? "Cargando cuentas…" : "Elegir cuenta"}
          options={accountItems}
          value={accountId}
          onChange={setAccountId}
        />

        <CategoryField
          label="Categoría de gasto"
          type="expense"
          value={categoryId}
          onChange={setCategoryId}
          disabled={isSaving}
          onCreateNew={activeSpace ? () => navigation.navigate("CreateCategory", { spaceId: activeSpace.id, type: "expense", lockType: true }) : undefined}
        />

      </PlanFormGroup>

      <PlanFormGroup title="Repetición y recordatorios">
        <SelectField
          label="¿Se repite?"
          value={otherFrequency ? "other" : frequency}
          onChange={chooseFrequency}
          options={RECURRENCE_OPTIONS}
        />

        {frequency !== "" && (
          <>
            {otherFrequency && (
              <View style={styles.otherFrequency}>
                <View style={styles.interval}>
                  <TextField
                    label="Cada"
                    placeholder="2"
                    value={intervalText}
                    type="number"
                    onChangeText={editRecurrenceNumber("interval", setIntervalText)}
                    errorText={recurrenceErrors.interval}
                  />
                </View>
                <View style={styles.unit}>
                  <SelectField
                    label="Período"
                    options={UNIT_OPTIONS}
                    value={frequency}
                    onChange={(value) => setFrequency(value as Frequency)}
                  />
                </View>
              </View>
            )}

            {frequency === "weekly" && (
              <SelectField
                label="Día de la semana"
                placeholder="Elegir día"
                options={WEEKDAY_OPTIONS}
                value={weekday}
                onChange={setWeekday}
              />
            )}

            {frequency === "monthly" && (
              <TextField
                label="Día del mes"
                placeholder="1-31"
                value={dayOfMonth}
                type="number"
                onChangeText={editRecurrenceNumber("dayOfMonth", setDayOfMonth)}
                errorText={recurrenceErrors.dayOfMonth}
              />
            )}

            <SelectField
              label="¿Hasta cuándo?"
              value={endType}
              onChange={(value) => setEndType(value as EndType)}
              options={END_OPTIONS}
            />

            {endType === "date" && (
              <DateTimeField
                label="Fecha de fin"
                value={endsAt}
                timezone={household ? timezone : undefined}
                onChange={(date) => setEndsAt(date)}
              />
            )}

            {endType === "count" && (
              <TextField
                label="¿Cuántos pagos en total?"
                placeholder="Ejemplo: 12"
                value={countText}
                type="number"
                onChangeText={editRecurrenceNumber("count", setCountText)}
                errorText={recurrenceErrors.count}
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
        {reminderOffsets.length > 0 && notificationPermission?.status === "granted" ? (
          <Typography.Caption styles={{ color: darkTheme.colors.textMuted }}>{reminderHint()}</Typography.Caption>
        ) : null}
        {reminderOffsets.length > 0 && notificationPermission && notificationPermission.status !== "granted" ? (
          <View style={styles.reminderPermissionHint}>
            <Typography.Caption styles={{ color: darkTheme.colors.textMuted }}>
              {canRequestNotifications
                ? "Las notificaciones están desactivadas. Actívalas para recibir este recordatorio."
                : "Las notificaciones están desactivadas. Actívalas en Ajustes para recibir este recordatorio."}
            </Typography.Caption>
            <AppButton
              variant="text"
              title={canRequestNotifications ? "Activar notificaciones" : "Abrir Ajustes"}
              nameIcon={canRequestNotifications ? "notifications" : "settings"}
              onPress={() => canRequestNotifications ? requestNotificationPermission.mutate() : Linking.openSettings()}
            />
          </View>
        ) : null}

        <TextField
          label="Nota (opcional)"
          placeholder="Escribe una nota"
          value={note}
          onChangeText={setNote}
          maxLength={1000}
          multiline
          numberOfLines={4}
        />

      </PlanFormGroup>
    </PlanningForm>
  );
};

export default CreateBillV2;

const styles = StyleSheet.create({
  // Con letra grande no caben juntos: el segundo baja a otra línea.
  otherFrequency: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  interval: { flexGrow: 1, flexBasis: 96 },
  unit: { flexGrow: 2, flexBasis: 180 },
  reminderPermissionHint: {
    gap: 4,
  },
});
