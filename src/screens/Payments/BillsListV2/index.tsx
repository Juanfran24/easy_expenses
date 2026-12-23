import React, { useCallback, useMemo, useState } from "react";
import { Alert, RefreshControl, SectionList, StyleSheet, View } from "react-native";
import { PlanSectionIntro } from "@/src/components/PlanSectionIntro";
import { PlanAddButton, planAddListPadding } from "../PlanAddButton";
import { darkTheme } from "@/src/shared/theme/semantic";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FilterChip } from "@/src/components/FilterChip";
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
import { serializeBill } from "@/src/models/Bill";
import { serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { classifyLoadError, Navigation } from "@/src/utils";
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
const viewOptions = Object.keys(VIEW_LABELS) as BillListView[];
const frequencyOptions = Object.keys(FREQUENCY_FILTERS) as FrequencyFilter[];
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
// listado y formulario (anexo §8.5): "Agregar obligación" y tocar una
// tarjeta (S-06.4) navegan a `CreateBillV2`. "Marcar pagado" (S-06.5) ejecuta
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
  const visibleCount = sections.reduce((count, section) => count + section.data.length, 0);
  const hasItemsInView = sectionsByView[view].some((section) => section.data.length > 0);

  const loadError =
    userSpacesQuery.error ??
    accountsQuery.error ??
    categoriesQuery.error ??
    billsQuery.error ??
    occurrencesQuery.error;
  const hasNoData = occurrences.length === 0;
  const isInitialLoading =
    (userSpacesQuery.isLoading ||
      accountsQuery.isLoading ||
      categoriesQuery.isLoading ||
      billsQuery.isLoading ||
      occurrencesQuery.isLoading) &&
    hasNoData &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = !!loadError && !offline && hasNoData;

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

  const handleMarkPaid = useCallback(
    (occurrence: BillOccurrenceWithBill) => {
      const stillAllowed = beginWrite();
      if (!stillAllowed) return;
      payMutation.mutate(
        { occurrenceId: occurrence.id, ...(household ? {
          expectedRevision: bills.find((bill) => bill.id === occurrence.billId)?.householdRevision ?? 0,
          expectedAmountMinor: occurrence.amountMinor, expectedDueAt: occurrence.dueAt.toISOString(),
        } : {}) },
        {
          onError: (error) => {
            if (household && stillAllowed()) void refetchAll();
            if (stillAllowed()) Alert.alert("Error", household ? error.message : "No se pudo marcar como pagada. Inténtalo de nuevo.");
          },
        }
      );
    },
    [beginWrite, bills, household, payMutation, refetchAll]
  );

  const handleConfirmUndo = useCallback(() => {
    if (!pendingUndo?.stillAllowed()) return;
    undoMutation.mutate(
      { occurrenceId: pendingUndo.occurrence.id, ...(household ? {
        transactionId: pendingUndo.occurrence.linkedTransactionId ?? undefined,
      } : {}) },
      {
        onSuccess: () => setPendingUndo((current) => current === pendingUndo ? null : current),
        onError: (error) => {
          if (pendingUndo.stillAllowed()) Alert.alert("Error", household ? error.message : "No se pudo deshacer el pago. Inténtalo de nuevo.");
        },
      }
    );
  }, [household, undoMutation, pendingUndo]);

  const renderBill = useCallback(({ item }: { item: BillListRow }) => {
    const { occurrence, frequencyLabel, overdueCount } = item;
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
          const bill = bills.find((candidate) => candidate.id === occurrence.billId);
          const rawOccurrence = occurrences.find((candidate) => candidate.id === occurrence.id);
          if (!bill || !rawOccurrence) return;
          navigation.navigate("CreateBillV2", {
            bill: serializeBill(bill),
            occurrence: serializeBillOccurrence(rawOccurrence),
          });
        }}
        onMarkPaid={canWrite ? () => handleMarkPaid(occurrence) : undefined}
        onUndo={canWrite ? () => {
          const stillAllowed = beginWrite();
          if (stillAllowed) setPendingUndo({ occurrence, stillAllowed });
        } : undefined}
        isMutating={
          (payMutation.isPending && payMutation.variables?.occurrenceId === occurrence.id) ||
          (undoMutation.isPending && undoMutation.variables?.occurrenceId === occurrence.id)
        }
      />
    );
  }, [
    timezone, accountNameById, categoryNameById, bills, occurrences, navigation, handleMarkPaid,
    beginWrite, canWrite, payMutation.isPending, payMutation.variables, undoMutation.isPending, undoMutation.variables,
  ]);

  if (hasBlockingError) {
    return (
      <View style={styles.container}>
        <ErrorState message={message} onRetry={refetchAll} />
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

  const isEmptyPlan = hasNoData && bills.length === 0;
  const emptyState = isEmptyPlan ? (
    <EmptyState
      icon="event-available"
      title="No tienes pagos programados."
      description={canWrite ? "Agrega uno para anticipar su vencimiento." : undefined}
    />
  ) : hasItemsInView ? (
    <EmptyState icon="filter-list" title="No hay resultados para esta repetición." />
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
            <PlanSectionIntro
              description="Consulta tus vencimientos y los pagos que ya realizaste."
            />
            {offline ? <OfflineBanner /> : null}
            {household && canWrite && billsWithSyncError.length > 0 ? (
              <ErrorState
                message={`No se pudieron sincronizar las cuotas de: ${billsWithSyncError.join(", ")}.`}
                onRetry={() => void handleRefresh()}
              />
            ) : null}
            {!isEmptyPlan ? (
              <View style={styles.controls}>
                <View style={styles.chipRow}>
                  {viewOptions.map((option) => (
                    <View key={option} style={styles.chip}>
                      <FilterChip
                        appearance="subtle"
                        label={view === option ? `✓ ${VIEW_LABELS[option]}` : VIEW_LABELS[option]}
                        selected={view === option}
                        onPress={() => setView(option)}
                      />
                    </View>
                  ))}
                </View>
                <Typography.LabelMedium styles={styles.secondaryText}>Filtrar por repetición</Typography.LabelMedium>
                <View style={styles.chipRow}>
                  {frequencyOptions.map((option) => (
                    <View key={option} style={styles.chip}>
                      <FilterChip
                        appearance="subtle"
                        label={frequency === option ? `✓ ${FREQUENCY_FILTERS[option]}` : FREQUENCY_FILTERS[option]}
                        selected={frequency === option}
                        onPress={() => setFrequency(option)}
                      />
                    </View>
                  ))}
                </View>
                <Typography.Caption accessibilityLiveRegion="polite" styles={styles.secondaryText}>
                  {`${VIEW_LABELS[view]}: ${visibleCount} ${visibleCount === 1 ? "pago" : "pagos"}`}
                </Typography.Caption>
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={emptyState}
      />
      {canWrite ? (
        <PlanAddButton
          section="bills"
          onPress={() => { if (beginWrite()) navigation.navigate("CreateBillV2", undefined); }}
        />
      ) : null}
      <ConfirmDialog
        visible={canWrite && !!undoTarget}
        title="Deshacer pago"
        message={
          undoTarget
            ? `¿Deshacer el pago de "${undoTarget.billName}" por ${formatMoney(
                undoTarget.amountMinor,
                undoTarget.currency
              )}? ${formatBillOriginalDue(undoTarget.dueAt, timezone)}. Se anulará la transacción vinculada y la obligación volverá a estar programada.`
            : ""
        }
        confirmLabel="Deshacer pago"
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
  controls: {
    gap: spacing[8],
    paddingTop: spacing[8],
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[6],
  },
  chip: {
    maxWidth: "100%",
  },
  secondaryText: {
    color: darkTheme.colors.textSecondary,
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
