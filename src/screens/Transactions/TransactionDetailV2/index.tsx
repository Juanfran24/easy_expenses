import React, { useMemo, useState } from "react";
import { useActiveSpace } from "@/src/features/spaces";
import { StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { RouteProp, useRoute } from "@react-navigation/native";
import { skipToken, useQuery } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { DetailScene, detailStyles } from "@/src/components/DetailScene";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { ErrorState } from "@/src/components/ErrorState";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Skeleton from "@/src/components/Skeleton";
import StatusBadge from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { getTransaction } from "@/src/data/firebase/repositories/transactionsRepository";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { formatMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { useAccounts } from "@/src/features/accounts";
import { useUndoBillOccurrencePayment } from "@/src/features/bills/hooks/useUndoBillOccurrencePayment";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useGoalContributionForTransaction } from "@/src/features/goals/hooks/useGoalContributionForTransaction";
import { buildDuplicateTransactionDraft } from "@/src/features/transactions/duplicateTransaction";
import { useUpdateTransaction } from "@/src/features/transactions/hooks/useUpdateTransaction";
import {
  deserializeFinanceTransaction,
  serializeFinanceTransaction,
  TransactionStatus,
  TransactionType,
} from "@/src/models/FinanceTransaction";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { RootStackParamList } from "@/src/navigation";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { formatDayTime } from "@/src/utils/dateFormat";
import { classifyLoadError, Navigation, summarizeLoad } from "@/src/utils";

type TransactionDetailV2RouteProp = RouteProp<RootStackParamList, "TransactionDetailV2">;

const TYPE_LABELS: Record<TransactionType, string> = {
  income: "Ingreso",
  expense: "Gasto",
  transfer: "Transferencia",
};

// Las mismas flechas que la lista de movimientos.
const TYPE_ICONS = {
  income: { icon: "arrow-down-left", color: color.textPrimary },
  expense: { icon: "arrow-up-right", color: color.negative },
  transfer: { icon: "repeat", color: color.textPrimary },
} as const;

// «Publicada» es lo normal y no se anuncia.
const STATUS_BADGES = {
  pending: { label: "Pendiente", tone: "warning", icon: "schedule" },
  posted: null,
  void: { label: "Anulado", tone: "negative", icon: "block" },
} as const satisfies Record<TransactionStatus, React.ComponentProps<typeof StatusBadge> | null>;

// S-05.7: detalle de una transacción v2 — plan §8.2/anexo §8.4 ("mostrar
// tipo, estado, monto, cuenta, categoría, fecha, autor y entidad vinculada";
// "acciones: duplicar, editar y anular según reglas"). Mismo patrón ADR-0010
// que CreateTransactionV2/TransactionsListV2: ruta registrada, alcanzable
// desde la lista v2. La ruta permite mostrar el movimiento mientras llega
// la lectura que se refresca tras editar, confirmar o anular.
const TransactionDetailV2 = () => {
  const money = useMoneyFormat();
  const navigation = Navigation();
  const route = useRoute<TransactionDetailV2RouteProp>();
  const { user } = useAuth();
  const { activeSpace, activeSpaceId } = useActiveSpace();

  const [scope] = useState(() => ({ uid: user?.uid, spaceId: activeSpaceId }));
  const inScope = !!scope.uid && !!scope.spaceId && scope.uid === user?.uid && scope.spaceId === activeSpaceId;
  const spaceId = inScope ? scope.spaceId : null;
  const initialTransaction = useMemo(() => deserializeFinanceTransaction(route.params.transaction), [route.params.transaction]);
  const transactionQuery = useQuery({
    queryKey: queryKeys.transactionDetail(spaceId ?? "no-space", scope.uid ?? "", initialTransaction.id),
    queryFn: spaceId ? () => getTransaction(spaceId, initialTransaction.id) : skipToken,
    placeholderData: inScope ? initialTransaction : undefined,
  });
  const transaction = transactionQuery.data ?? initialTransaction;
  const [confirmVoidVisible, setConfirmVoidVisible] = useState(false);

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const updateTransactionMutation = useUpdateTransaction();
  const undoPaymentMutation = useUndoBillOccurrencePayment();
  const isChangingStatus = updateTransactionMutation.isPending || undoPaymentMutation.isPending;

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const accountNameById = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );

  const isTransfer = transaction.type === "transfer";
  const accountName = transaction.accountId ? accountNameById[transaction.accountId] : undefined;
  const categoryName = transaction.categoryId
    ? categoryNameById[transaction.categoryId]
    : undefined;
  const sourceAccountName = transaction.sourceAccountId
    ? accountNameById[transaction.sourceAccountId]
    : undefined;
  const destinationAccountName = transaction.destinationAccountId
    ? accountNameById[transaction.destinationAccountId]
    : undefined;

  const amountPrefix = isTransfer ? "" : transaction.type === "income" ? "+" : "-";
  // The confirmation always shows the real amount.
  const formattedAmount = formatMoney(transaction.amountMinor, transaction.currency);
  const amountLabel = `${amountPrefix}${money(transaction.amountMinor, transaction.currency)}`;
  const formattedDate = formatDayTime(transaction.occurredAt, activeSpace?.space.timezone);

  const repeats = transaction.type === "expense" && transaction.costNature === "fixed";
  const linkedEntityLabel = transaction.billOccurrenceId
    ? "Un pago programado"
    : transaction.recurringOccurrenceId
    ? "Un movimiento que se repite"
    : undefined;

  const isHousehold = activeSpace?.space.type === "household";
  const authorLabel = transaction.createdBy === user?.uid ? "Tú" : "Otra persona del espacio";

  const canWrite = !!activeSpace && activeSpace.role !== "viewer";
  const managedInPlan = isHousehold && !!transaction.billOccurrenceId;
  const canEdit = canWrite && !managedInPlan && transaction.status !== "void";
  const canVoid = canWrite && !managedInPlan && (transaction.status === "pending" || transaction.status === "posted");
  const canConfirm = canWrite && !managedInPlan && transaction.status === "pending";
  if (!canVoid && confirmVoidVisible) setConfirmVoidVisible(false);

  const contributionQuery = useGoalContributionForTransaction(transaction.id, inScope && isTransfer && canVoid);
  // Mientras carga o si falló, no se sabe: anular también quitaría el aporte, así que se avisa.
  const contributionNotice = !isTransfer ? ""
    : contributionQuery.data ? " También se quitará el aporte de la meta."
    : contributionQuery.isSuccess ? ""
    : " Si es un aporte a una meta, también se quitará de ella.";

  const loadError = transactionQuery.error ?? accountsQuery.error ?? categoriesQuery.error;
  const { blockingMessage } = summarizeLoad([transactionQuery, accountsQuery, categoriesQuery]);
  // Solo la falta de red deja seguir viendo lo cargado: un acceso retirado oculta el movimiento.
  const hasBlockingError = !inScope || !!blockingMessage || (transactionQuery.isError && !classifyLoadError(transactionQuery.error).offline);
  const isLoading = accountsQuery.isLoading || categoriesQuery.isLoading;

  const handleEdit = () => {
    if (!canEdit) return;
    navigation.navigate("CreateTransactionV2", {
      type: transaction.type,
      isEditing: true,
      transaction: serializeFinanceTransaction(transaction),
    });
  };

  const handleDuplicate = () => {
    if (!canWrite) return;
    const draft = buildDuplicateTransactionDraft(transaction);
    navigation.navigate("CreateTransactionV2", {
      type: draft.type,
      isEditing: false,
      transaction: serializeFinanceTransaction(draft),
    });
  };

  const changeStatus = async (nextStatus: TransactionStatus) => {
    if (!user?.uid || !canWrite || managedInPlan) return;
    try {
      // Anular solo el gasto dejaría el pago como «Pagado» en Plan.
      if (nextStatus === "void" && transaction.billOccurrenceId) {
        await undoPaymentMutation.mutateAsync({
          occurrenceId: transaction.billOccurrenceId,
          transactionId: transaction.id,
        });
        return;
      }
      await updateTransactionMutation.mutateAsync({
        transactionId: transaction.id,
        patch: { status: nextStatus },
      });
    } catch (error) {
      console.error("Error al cambiar el estado de la transacción:", error);
      setConfirmVoidVisible(false);
      if (error instanceof UnconfirmedWriteError) return AppDialog.alert("Cambio sin confirmar", error.message);
      AppDialog.alert("No se guardó el cambio", "Revisa tu conexión e inténtalo de nuevo.");
    }
  };

  const handleConfirm = () => {
    changeStatus("posted");
  };

  const handleVoid = () => {
    setConfirmVoidVisible(true);
  };

  const handleVoidConfirm = async () => {
    try {
      await changeStatus("void");
    } finally {
      setConfirmVoidVisible(false);
    }
  };

  if (hasBlockingError) {
    const { message } = classifyLoadError(loadError);
    return (
      <ScreenScaffold scroll>
        <AppTopBar title="Detalle del movimiento" onBack={() => navigation.goBack()} />
        <ErrorState
          message={inScope ? message : "No encontramos este movimiento en este espacio."}
          retryLabel={inScope ? undefined : "Volver"}
          onRetry={inScope ? () => {
            transactionQuery.refetch();
            accountsQuery.refetch();
            categoriesQuery.refetch();
          } : () => navigation.goBack()}
        />
      </ScreenScaffold>
    );
  }

  if (isLoading) {
    return (
      <ScreenScaffold scroll contentContainerStyle={styles.screenContent}>
        <AppTopBar title="Detalle del movimiento" onBack={() => navigation.goBack()} />
        <View style={styles.loadingContent}>
          <Skeleton width="55%" height={24} borderRadius={radius.full} />
          <Skeleton width="70%" height={40} borderRadius={radius.control} />
          <Skeleton height={56} borderRadius={radius.surface} />
          <Skeleton height={56} borderRadius={radius.surface} />
          <Skeleton height={56} borderRadius={radius.surface} />
        </View>
      </ScreenScaffold>
    );
  }

  const typeIcon = TYPE_ICONS[transaction.type];
  const statusBadge = STATUS_BADGES[transaction.status];

  return (
    <DetailScene
      title="Detalle del movimiento"
      onBack={() => navigation.goBack()}
      hero={
        <>
          <View style={styles.type}>
            <Feather name={typeIcon.icon} size={16} color={typeIcon.color} importantForAccessibility="no" />
            <Typography.Caption styles={detailStyles.eyebrow}>{TYPE_LABELS[transaction.type]}</Typography.Caption>
          </View>
          <Typography.Figure
            styles={[detailStyles.amount, {
              textDecorationLine: transaction.status === "void" ? "line-through" : "none",
            }]}
          >
            {amountLabel}
          </Typography.Figure>
          {transaction.payee ? <Typography.LabelLarge styles={styles.payee}>{transaction.payee}</Typography.LabelLarge> : null}
          {statusBadge ? <StatusBadge {...statusBadge} /> : null}
        </>
      }
    >
        <View>
          {isTransfer ? (
            <DetailRow
              label="Cuentas"
              value={`${sourceAccountName ?? "Cuenta"} → ${destinationAccountName ?? "Cuenta"}`}
            />
          ) : (
            <>
              <DetailRow label="Cuenta" value={accountName ?? "Sin cuenta"} />
              <DetailRow label="Categoría" value={categoryName ?? "Sin categoría"} />
            </>
          )}
          <DetailRow label="Fecha" value={formattedDate} />
          {isHousehold ? <DetailRow label="Lo registró" value={authorLabel} /> : null}
          {transaction.note ? <DetailRow label="Nota" value={transaction.note} /> : null}
          {repeats ? <DetailRow label="¿Se repite?" value="Sí" /> : null}
          {linkedEntityLabel ? <DetailRow label="Relacionado con" value={linkedEntityLabel} /> : null}
          {managedInPlan && canWrite && transaction.status !== "void"
            ? <Typography.BodyMedium>Para corregir este gasto, ve a Plan › Pagos › Historial y deshaz el pago. Después, en Pendientes, edítalo y márcalo como pagado: quedará con la fecha de ese día.</Typography.BodyMedium>
            : null}
        </View>

        {repeats && transaction.status !== "void" ? <AppButton variant="secondary" title="Ver pagos programados" nameIcon="event-repeat" onPress={() => navigation.navigate("Home", { screen: "Plan", params: { section: "bills" } })} /> : null}

        {canWrite ? <View style={styles.actions}>
          {canConfirm ? (
            <AppButton
              title={isChangingStatus ? "Confirmando..." : "Confirmar movimiento"}
              onPress={handleConfirm}
              loading={isChangingStatus}
              variant="primary"
            />
          ) : null}
          <View style={styles.pair}>
            {canEdit ? <View style={styles.half}><AppButton title="Editar" nameIcon="edit" onPress={handleEdit} variant="secondary" /></View> : null}
            <View style={styles.half}><AppButton title="Duplicar" nameIcon="content-copy" onPress={handleDuplicate} variant="secondary" /></View>
          </View>
          {canVoid ? (
            <AppButton
              title={isChangingStatus ? "Anulando..." : "Anular movimiento"}
              onPress={handleVoid}
              loading={isChangingStatus}
              variant="text"
              borderless
              textAndIconColor={color.negative}
            />
          ) : null}
        </View> : null}

      <ConfirmDialog
        visible={canVoid && confirmVoidVisible}
        title="Anular movimiento"
        message={`El movimiento de ${formattedAmount} del ${formattedDate} ya no contará en tus saldos ni presupuestos. Lo seguirás viendo en Historial.${
          transaction.billOccurrenceId ? " El pago programado volverá a quedar pendiente en Plan." : ""
        }${contributionNotice}`}
        confirmLabel="Sí, anular"
        tone="destructive"
        loading={isChangingStatus}
        onConfirm={handleVoidConfirm}
        onCancel={() => setConfirmVoidVisible(false)}
      />
    </DetailScene>
  );
};

const DetailRow = ({ label, value }: { label: string; value: string }) => (
  <View style={detailStyles.row}>
    <Typography.Caption styles={detailStyles.label}>{label}</Typography.Caption>
    <Typography.BodyMedium styles={detailStyles.value}>{value}</Typography.BodyMedium>
  </View>
);

export default TransactionDetailV2;

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: spacing[24],
  },
  loadingContent: {
    marginTop: spacing[24],
    gap: spacing[12],
  },
  type: { flexDirection: "row", alignItems: "center", gap: spacing[6] },
  payee: { textAlign: "center" },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: spacing[12] },
  half: { flexGrow: 1, flexBasis: 140 },
  actions: {
    gap: spacing[12],
  },
});
