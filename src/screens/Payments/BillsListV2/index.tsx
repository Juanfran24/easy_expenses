import React, { useCallback, useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { FlexBox } from "@/src/components/FlexBox";
import BillCard from "@/src/components/BillCard";
import colors from "@/src/constants/colors";
import { formatMoney } from "@/src/domain/money";
import { useAccounts } from "@/src/features/accounts";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useUserSpaces } from "@/src/features/spaces";
import {
  BILL_GROUP_LABELS,
  BILL_GROUP_ORDER,
  BillOccurrenceWithBill,
  groupBillOccurrences,
  joinBillOccurrencesWithBills,
  usePayBillOccurrence,
  useUndoBillOccurrencePayment,
  useBillOccurrences,
  useBills,
} from "@/src/features/bills";
import { serializeBill } from "@/src/models/Bill";
import { serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { useStore } from "@/src/store";
import { classifyLoadError, Navigation } from "@/src/utils";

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
const BillsListV2 = () => {
  const navigation = Navigation();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const [refreshing, setRefreshing] = useState(false);
  const [undoTarget, setUndoTarget] = useState<BillOccurrenceWithBill | null>(null);

  const userSpacesQuery = useUserSpaces();
  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const billsQuery = useBills();
  const occurrencesQuery = useBillOccurrences();
  const payMutation = usePayBillOccurrence();
  const undoMutation = useUndoBillOccurrencePayment();

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const bills = useMemo(() => billsQuery.data ?? [], [billsQuery.data]);
  const occurrences = useMemo(() => occurrencesQuery.data ?? [], [occurrencesQuery.data]);

  const timezone =
    userSpacesQuery.data?.find((entry) => entry.space.id === activeSpaceId)?.space.timezone ??
    FALLBACK_TIMEZONE;

  const accountNameById = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );

  const groups = useMemo(
    () => groupBillOccurrences(joinBillOccurrencesWithBills(occurrences, bills, timezone)),
    [occurrences, bills, timezone]
  );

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
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const handleMarkPaid = useCallback(
    (occurrence: BillOccurrenceWithBill) => {
      payMutation.mutate(
        { occurrenceId: occurrence.id },
        {
          onError: () => {
            Alert.alert("Error", "No se pudo marcar como pagada. Inténtalo de nuevo.");
          },
        }
      );
    },
    [payMutation]
  );

  const handleConfirmUndo = useCallback(() => {
    if (!undoTarget) return;
    undoMutation.mutate(
      { occurrenceId: undoTarget.id },
      {
        onSuccess: () => setUndoTarget(null),
        onError: () => {
          Alert.alert("Error", "No se pudo deshacer el pago. Inténtalo de nuevo.");
        },
      }
    );
  }, [undoMutation, undoTarget]);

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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[colors.primary.medium]}
          progressBackgroundColor={colors.backgrounds.medium}
        />
      }
    >
      <FlexBox style={styles.header}>
        <Typography.H5.SemiBold>Obligaciones</Typography.H5.SemiBold>
        <AppButton
          variant="secondary"
          title="Agregar obligación"
          onPress={() => navigation.navigate("CreateBillV2", undefined)}
        />
      </FlexBox>
      {offline && (
        <View style={{ marginTop: 16 }}>
          <OfflineBanner />
        </View>
      )}

      {hasNoData ? (
        <EmptyState
          icon="event-available"
          title="No tienes pagos programados."
          description="Agrega uno para anticipar su vencimiento."
        />
      ) : (
        BILL_GROUP_ORDER.map((key) => {
          const items = groups[key];
          if (items.length === 0) return null;
          return (
            <FlexBox key={key} style={styles.group}>
              <Typography.H6.SemiBold styles={{ color: colors.textsAndIcons.dark }}>
                {`${BILL_GROUP_LABELS[key]} (${items.length})`}
              </Typography.H6.SemiBold>
              <FlexBox style={{ gap: 10 }}>
                {items.map((occurrence) => (
                  <BillCard
                    key={occurrence.id}
                    occurrence={occurrence}
                    timezone={timezone}
                    accountName={
                      occurrence.defaultAccountId
                        ? accountNameById[occurrence.defaultAccountId]
                        : undefined
                    }
                    categoryName={categoryNameById[occurrence.categoryId]}
                    onPress={() => {
                      const bill = bills.find((candidate) => candidate.id === occurrence.billId);
                      const rawOccurrence = occurrences.find(
                        (candidate) => candidate.id === occurrence.id
                      );
                      if (!bill || !rawOccurrence) return;
                      navigation.navigate("CreateBillV2", {
                        bill: serializeBill(bill),
                        occurrence: serializeBillOccurrence(rawOccurrence),
                      });
                    }}
                    onMarkPaid={() => handleMarkPaid(occurrence)}
                    onUndo={() => setUndoTarget(occurrence)}
                    isMutating={
                      (payMutation.isPending &&
                        payMutation.variables?.occurrenceId === occurrence.id) ||
                      (undoMutation.isPending &&
                        undoMutation.variables?.occurrenceId === occurrence.id)
                    }
                  />
                ))}
              </FlexBox>
            </FlexBox>
          );
        })
      )}

      <ConfirmDialog
        visible={!!undoTarget}
        title="Deshacer pago"
        message={
          undoTarget
            ? `¿Deshacer el pago de "${undoTarget.billName}" por ${formatMoney(
                undoTarget.amountMinor,
                undoTarget.currency
              )}? Se anulará la transacción vinculada y la obligación volverá a estar programada.`
            : ""
        }
        confirmLabel="Deshacer pago"
        tone="destructive"
        loading={undoMutation.isPending}
        onConfirm={handleConfirmUndo}
        onCancel={() => setUndoTarget(null)}
      />
    </ScrollView>
  );
};

export default BillsListV2;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 110,
  },
  group: {
    gap: 12,
    marginTop: 24,
  },
});
