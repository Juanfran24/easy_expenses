import React, { useCallback, useMemo, useRef, useState } from "react";
import { RefreshControl, SectionList, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { PlanAddButton, planAddListPadding } from "../PlanAddButton";
import { PlanEmptyState } from "../PlanEmptyState";
import { BillActionsSheet } from "@/src/components/BillActionsSheet";
import { billFailureMessage } from "@/src/components/BillActionsSheet/failureMessage";
import { darkTheme } from "@/src/shared/theme/semantic";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { SelectField } from "@/src/components/SelectField";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { FlexBox } from "@/src/components/FlexBox";
import BillCard from "@/src/components/BillCard";
import { formatBillOriginalDue } from "@/src/components/BillCard/formatBillDate";
import { formatMoney } from "@/src/domain/money";
import { useAccounts } from "@/src/features/accounts";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useUserSpaces } from "@/src/features/spaces";
import {
  BillOccurrenceWithBill,
  joinBillOccurrencesWithBills,
  usePayBillOccurrence,
  useUndoBillOccurrencePayment,
  useBillOccurrences,
  useBills,
} from "@/src/features/bills";
import { confirmWrite, UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { serializeBill } from "@/src/models/Bill";
import { type BillOccurrence, serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { summarizeLoad, Navigation } from "@/src/utils";
import {
  buildBillListSections,
  filterBillListSections,
  FREQUENCY_FILTERS,
  type BillListRow,
  type BillListView,
  type FrequencyFilter,
} from "./billListPresentation";
import { canWritePlan, usePlanWriteGuard } from "../planAccess";
import { useHouseholdBillSync } from "@/src/features/bills/hooks/useHouseholdBillSync";

const VIEW_LABELS = { pending: "Pendientes", history: "Historial" } satisfies Record<BillListView, string>;
const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
const viewOptions = toOptions(VIEW_LABELS);
const frequencyOptions = toOptions(FREQUENCY_FILTERS);
const showFailure = (title: string, error: unknown) => {
  console.error(`${title}:`, error);
  AppDialog.alert(error instanceof UnconfirmedWriteError ? "Cambio sin confirmar" : title, billFailureMessage(error));
};
const billRowKey = ({ occurrence }: BillListRow) => occurrence.id;

// Sin Space cargado todavía (primer render, antes de que useUserSpaces
// resuelva), no hay forma de saber la zona horaria real del espacio. Se usa
// la del dispositivo solo como valor de arranque: por debajo de esto la
// pantalla ya espera a `userSpacesQuery` antes de pintar contenido, así que
// en régimen estable el cálculo de vencidas/próximas/futuras siempre corre
// con la zona horaria real del espacio (plan §9.1), nunca con este fallback.
const FALLBACK_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

// S-06.3/U-06.1: reemplaza la pantalla `Payments` (v1) para usuarios con
// `dataVersion === "v2"` (ver PaymentsGate.tsx). Separa definitivamente
// listado y formulario (anexo §8.5): "Nuevo pago" y tocar un pago del
// historial (S-06.4) navegan a `CreateBillV2`; tocar uno pendiente abre
// `BillActionsSheet`. "Marcar pagado" (S-06.5) ejecuta
// el batch atómico directo al tocar el botón de la tarjeta — no es una
// acción destructiva, no pasa por `ConfirmDialog` (anexo/U-06.3 solo lo pide
// para "deshacer pago"). "Deshacer pago" sí abre `ConfirmDialog` porque
// anula una transacción ya registrada.
const BillsListV2 = ({ canCreate = true }: { canCreate?: boolean }) => {
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const [view, setView] = useState<BillListView>("pending");
  const [frequency, setFrequency] = useState<FrequencyFilter>("all");
  return <SpaceBillsList
    key={activeSpaceId}
    activeSpaceId={activeSpaceId}
    canCreate={canCreate}
    view={view}
    setView={setView}
    frequency={frequency}
    setFrequency={setFrequency}
  />;
};

// Keep list filters, but do not reuse mutation observers or confirmation state
// for a different space.
const SpaceBillsList = ({ activeSpaceId, canCreate, view, setView, frequency, setFrequency }: {
  activeSpaceId: string | null;
  canCreate: boolean;
  view: BillListView;
  setView: (view: BillListView) => void;
  frequency: FrequencyFilter;
  setFrequency: (frequency: FrequencyFilter) => void;
}) => {
  const navigation = Navigation();
  const [refreshing, setRefreshing] = useState(false);
  const [pendingUndo, setPendingUndo] = useState<{
    occurrence: BillOccurrenceWithBill;
    stillAllowed: () => boolean;
  } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const paying = useRef(new Map<string, Promise<unknown>>());
  const notifySuccess = useSuccessNotice();

  const userSpacesQuery = useUserSpaces();
  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const billsQuery = useBills();
  const occurrencesQuery = useBillOccurrences();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const bills = useMemo(() => billsQuery.data ?? [], [billsQuery.data]);
  const occurrences = useMemo(() => occurrencesQuery.data ?? [], [occurrencesQuery.data]);

  const membership = userSpacesQuery.data?.find((entry) => entry.space.id === activeSpaceId);
  const household = membership?.space.type === "household";
  const payMutation = usePayBillOccurrence(household);
  const undoMutation = useUndoBillOccurrencePayment(household);
  const canWrite = canCreate && canWritePlan(membership?.role);
  const { refetch: refreshHouseholdBills, failed: billsWithSyncError } = useHouseholdBillSync(
    household ? activeSpaceId : null, canWrite, billsQuery.data, occurrencesQuery.data,
  );
  const beginWrite = usePlanWriteGuard(activeSpaceId, canWrite);
  const timezone = membership?.space.timezone ?? FALLBACK_TIMEZONE;

  // Close an open confirmation when its space or permission changes. The
  // callback also checks its lease in case the previous handler was retained.
  const [previousCanWrite, setPreviousCanWrite] = useState(canWrite);
  if (previousCanWrite !== canWrite) {
    setPreviousCanWrite(canWrite);
    setPendingUndo(null);
  }
  const undoTarget = pendingUndo?.occurrence;

  // Se busca en los datos vivos: tras un rechazo, la hoja sigue con la versión nueva del pago.
  const openOccurrence = occurrences.find(({ id, status }) => id === openId && status === "scheduled");
  const openBill = openOccurrence && bills.find(({ id }) => id === openOccurrence.billId);
  if (openId && !openBill) setOpenId(null);

  const accountNameById = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );

  const sectionsByView = useMemo(
    () => buildBillListSections(joinBillOccurrencesWithBills(occurrences, bills, timezone), bills),
    [occurrences, bills, timezone]
  );
  const sections = useMemo(
    () => filterBillListSections(sectionsByView[view], frequency),
    [sectionsByView, view, frequency]
  );
  const hasItemsInView = sectionsByView[view].some((section) => section.data.length > 0);

  const { blockingMessage, isInitialLoading, offline } = summarizeLoad([
    userSpacesQuery,
    accountsQuery,
    categoriesQuery,
    billsQuery,
    occurrencesQuery,
  ]);

  const refetchAll = useCallback(async () => {
    await Promise.all([
      userSpacesQuery.refetch(),
      accountsQuery.refetch(),
      categoriesQuery.refetch(),
      billsQuery.refetch(),
      occurrencesQuery.refetch(),
    ]);
  }, [userSpacesQuery, accountsQuery, categoriesQuery, billsQuery, occurrencesQuery]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (household && canWrite && bills.some((bill) => bill.active && bill.recurrence)) {
        await refreshHouseholdBills();
      }
      await refetchAll();
    } finally {
      setRefreshing(false);
    }
  }, [bills, canWrite, household, refetchAll, refreshHouseholdBills]);

  // Único camino para pagar, desde la fila y desde la hoja: un pago que se está guardando no se envía otra vez.
  const pay = useCallback(
    async (occurrence: BillOccurrence, stillAllowed: () => boolean) => {
      let saving = paying.current.get(occurrence.id);
      if (!saving) {
        saving = payMutation.mutateAsync({ occurrenceId: occurrence.id, ...(household ? {
          expectedRevision: bills.find((bill) => bill.id === occurrence.billId)?.householdRevision ?? 0,
          expectedAmountMinor: occurrence.amountMinor, expectedDueAt: occurrence.dueAt.toISOString(),
        } : {}) }).catch((error: unknown) => {
          if (household && stillAllowed()) void refetchAll();
          throw error;
        }).finally(() => paying.current.delete(occurrence.id));
        paying.current.set(occurrence.id, saving);
      }
      // Sin conexión el guardado no termina: sin límite, la hoja se quedaría bloqueada.
      await confirmWrite(saving);
      // La tarjeta pasa al siguiente vencimiento: sin aviso parece que no se pagó y se toca otra vez.
      if (stillAllowed()) notifySuccess("Pago registrado");
    },
    [bills, household, notifySuccess, payMutation, refetchAll]
  );

  const handleMarkPaid = useCallback(
    async (occurrence: BillOccurrence) => {
      const stillAllowed = beginWrite();
      if (!stillAllowed || paying.current.has(occurrence.id)) return;
      try {
        await pay(occurrence, stillAllowed);
      } catch (error) {
        if (stillAllowed()) showFailure("No se marcó como pagado", error);
      }
    },
    [beginWrite, pay]
  );

  const openForm = useCallback(
    (occurrence: BillOccurrence) => {
      const bill = bills.find((candidate) => candidate.id === occurrence.billId);
      const rawOccurrence = occurrences.find((candidate) => candidate.id === occurrence.id);
      if (!bill || !rawOccurrence) return;
      navigation.navigate("CreateBillV2", {
        bill: serializeBill(bill),
        occurrence: serializeBillOccurrence(rawOccurrence),
      });
    },
    [bills, navigation, occurrences]
  );

  const handleConfirmUndo = useCallback(() => {
    if (!pendingUndo?.stillAllowed()) return;
    undoMutation.mutate(
      { occurrenceId: pendingUndo.occurrence.id, ...(household ? {
        transactionId: pendingUndo.occurrence.linkedTransactionId ?? undefined,
      } : {}) },
      {
        onSuccess: () => {
          setPendingUndo((current) => current === pendingUndo ? null : current);
          if (pendingUndo.stillAllowed()) notifySuccess("Pago deshecho");
        },
        onError: (error) => {
          if (!pendingUndo.stillAllowed()) return;
          setPendingUndo((current) => current === pendingUndo ? null : current);
          showFailure("No se deshizo el pago", error);
        },
      }
    );
  }, [household, notifySuccess, undoMutation, pendingUndo]);

  const renderBill = useCallback(({ item }: { item: BillListRow }) => {
    const { occurrence, frequencyLabel, overdueCount } = item;
    const isMutating =
      (payMutation.isPending && payMutation.variables?.occurrenceId === occurrence.id) ||
      (undoMutation.isPending && undoMutation.variables?.occurrenceId === occurrence.id);
    return (
      <BillCard
        occurrence={occurrence}
        timezone={timezone}
        frequencyLabel={frequencyLabel}
        overdueCount={overdueCount}
        accountName={
          occurrence.defaultAccountId ? accountNameById[occurrence.defaultAccountId] : undefined
        }
        categoryName={categoryNameById[occurrence.categoryId]}
        onPress={() => {
          if (occurrence.status !== "scheduled") openForm(occurrence);
          else if (!isMutating) setOpenId(occurrence.id);
        }}
        onMarkPaid={canWrite ? () => void handleMarkPaid(occurrence) : undefined}
        onUndo={canWrite ? () => {
          const stillAllowed = beginWrite();
          if (stillAllowed) setPendingUndo({ occurrence, stillAllowed });
        } : undefined}
        isMutating={isMutating}
      />
    );
  }, [
    timezone, accountNameById, categoryNameById, openForm, handleMarkPaid,
    beginWrite, canWrite, payMutation.isPending, payMutation.variables, undoMutation.isPending, undoMutation.variables,
  ]);

  if (blockingMessage) {
    return (
      <View style={styles.container}>
        <ErrorState message={blockingMessage} onRetry={refetchAll} />
      </View>
    );
  }

  if (isInitialLoading) {
    return (
      <View style={styles.container}>
        <FlexBox style={{ gap: 16, padding: 24 }}>
          <Skeleton width="50%" height={24} />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={72} borderRadius={12} />
          ))}
        </FlexBox>
      </View>
    );
  }

  const isEmptyPlan = occurrences.length === 0 && bills.length === 0;
  const createBill = () => { if (beginWrite()) navigation.navigate("CreateBillV2", undefined); };
  const emptyState = isEmptyPlan ? canWrite ? (
    <PlanEmptyState
      icon="event-available"
      title="Anota lo que pagas cada mes"
      description="Arriendo, internet, el gimnasio. Verás cuánto viene y cuándo vence, y te avisamos antes si quieres."
      actionLabel="Agregar un pago"
      onAction={createBill}
    />
  ) : (
    <EmptyState icon="event-available" title="No tienes pagos programados." />
  ) : hasItemsInView ? (
    <EmptyState icon="filter-list" title="No hay pagos con esa repetición." />
  ) : view === "pending" ? (
    <EmptyState icon="event-available" title="No tienes pagos pendientes." description="Consulta tus pagos realizados u omitidos en Historial." />
  ) : (
    <EmptyState icon="history" title="Aún no hay pagos en el historial." />
  );

  return (
    <>
      <SectionList
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        style={styles.container}
        contentContainerStyle={styles.content}
        sections={sections}
        keyExtractor={billRowKey}
        renderItem={renderBill}
        renderSectionHeader={({ section }) => (
          <Typography.TitleMedium accessibilityRole="header" styles={styles.groupHeading}>
            {section.title}
          </Typography.TitleMedium>
        )}
        ItemSeparatorComponent={BillSeparator}
        stickySectionHeadersEnabled={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[darkTheme.colors.brandPrimary]}
            progressBackgroundColor={darkTheme.colors.surfaceCard}
          />
        }
        ListHeaderComponent={
          <>
            {offline ? <OfflineBanner /> : null}
            {household && canWrite && billsWithSyncError.length > 0 ? (
              <ErrorState
                message={`No pudimos actualizar estos pagos: ${billsWithSyncError.join(", ")}.`}
                onRetry={() => void handleRefresh()}
              />
            ) : null}
            {!isEmptyPlan ? (
              <View style={styles.chipRow}>
                <SelectField
                  chip
                  label="Estado"
                  value={view}
                  options={viewOptions}
                  onChange={(value) => setView(value as BillListView)}
                  testID="bills-view-select"
                />
                <SelectField
                  chip
                  label="Repetición"
                  displayValue={frequency === "none" ? FREQUENCY_FILTERS.none : `Repetición: ${FREQUENCY_FILTERS[frequency].toLowerCase()}`}
                  value={frequency}
                  options={frequencyOptions}
                  onChange={(value) => setFrequency(value as FrequencyFilter)}
                  testID="bills-frequency-select"
                />
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={emptyState}
      />
      {canWrite && !isEmptyPlan ? <PlanAddButton section="bills" onPress={createBill} /> : null}
      {openOccurrence && openBill ? (
        <BillActionsSheet
          bill={openBill}
          occurrence={openOccurrence}
          occurrences={occurrences}
          accountName={openBill.defaultAccountId ? accountNameById[openBill.defaultAccountId] : undefined}
          categoryName={categoryNameById[openBill.categoryId]}
          canWrite={canWrite}
          onMarkPaid={async () => {
            const stillAllowed = beginWrite();
            if (stillAllowed) await pay(openOccurrence, stillAllowed);
          }}
          onEdit={() => openForm(openOccurrence)}
          onClose={() => setOpenId(null)}
        />
      ) : null}
      <ConfirmDialog
        visible={canWrite && !!undoTarget}
        title="Deshacer pago"
        message={
          undoTarget
            ? `¿Deshacer el pago de «${undoTarget.billName}» por ${formatMoney(
                undoTarget.amountMinor,
                undoTarget.currency
              )}? ${formatBillOriginalDue(undoTarget.dueAt, timezone)}. Se anulará el gasto que se registró y el pago quedará pendiente.`
            : ""
        }
        confirmLabel="Deshacer"
        tone="destructive"
        loading={undoMutation.isPending}
        onConfirm={handleConfirmUndo}
        onCancel={() => setPendingUndo(null)}
      />
    </>
  );
};

const BillSeparator = () => <View style={styles.separator} />;

export default BillsListV2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 0,
    paddingTop: 8,
    paddingBottom: planAddListPadding,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[8],
    paddingTop: spacing[4],
  },
  groupHeading: {
    color: darkTheme.colors.textPrimary,
    marginTop: spacing[16],
    marginBottom: spacing[8],
  },
  separator: {
    height: spacing[10],
  },
});
