import React, { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AppButton } from "@/src/components/AppButton";
import { ErrorState } from "@/src/components/ErrorState";
import Typography from "@/src/components/Typography";
import { FlexBox } from "@/src/components/FlexBox";
import colors from "@/src/constants/colors";
import { formatMoney } from "@/src/domain/money";
import { useAccounts } from "@/src/features/accounts";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useUpdateTransaction } from "@/src/features/transactions/hooks/useUpdateTransaction";
import { buildDuplicateTransactionDraft } from "@/src/features/transactions/duplicateTransaction";
import {
  deserializeFinanceTransaction,
  FinanceTransaction,
  serializeFinanceTransaction,
  TransactionStatus,
  TransactionType,
} from "@/src/models/FinanceTransaction";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { classifyLoadError, Navigation } from "@/src/utils";
import { RootStackParamList } from "@/src/navigation";

type TransactionDetailV2RouteProp = RouteProp<RootStackParamList, "TransactionDetailV2">;

const TYPE_LABELS: Record<TransactionType, string> = {
  income: "Ingreso",
  expense: "Gasto",
  transfer: "Transferencia",
};

const STATUS_LABELS: Record<TransactionStatus, string> = {
  pending: "Pendiente",
  posted: "Publicada",
  void: "Anulada",
};

const STATUS_COLORS: Record<TransactionStatus, string> = {
  pending: colors.complements.yellow,
  posted: colors.complements.green,
  void: colors.textsAndIcons.dark,
};

// S-05.7: detalle de una transacción v2 — plan §8.2/anexo §8.4 ("mostrar
// tipo, estado, monto, cuenta, categoría, fecha, autor y entidad vinculada";
// "acciones: duplicar, editar y anular según reglas"). Mismo patrón ADR-0010
// que CreateTransactionV2/TransactionsListV2: ruta registrada, alcanzable
// desde la lista v2, pero fuera del flujo real hasta el cutover de S-05.8.
// Recibe la transacción completa por parámetros de navegación (igual que la
// edición) en vez de volver a pedirla por id — la lista ya la tiene en
// memoria, y no hay reglas de Firestore propias todavía para una lectura
// real por id contra un backend no-emulador.
const TransactionDetailV2 = () => {
  const navigation = Navigation();
  const route = useRoute<TransactionDetailV2RouteProp>();
  const { user } = useAuth();

  const [transaction, setTransaction] = useState<FinanceTransaction>(() =>
    deserializeFinanceTransaction(route.params.transaction)
  );

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const updateTransactionMutation = useUpdateTransaction();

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

  const amountColor = isTransfer
    ? colors.textsAndIcons.main
    : transaction.type === "income"
    ? colors.complements.green
    : colors.error.main;
  const amountPrefix = isTransfer ? "" : transaction.type === "income" ? "+" : "-";

  const linkedEntityLabel = transaction.billOccurrenceId
    ? "Vinculada a una obligación"
    : transaction.recurringOccurrenceId
    ? "Vinculada a una recurrencia"
    : undefined;

  const authorLabel =
    transaction.createdBy === user?.uid ? "Tú" : transaction.createdBy;

  const canEdit = transaction.status !== "void";
  const canVoid = transaction.status === "pending" || transaction.status === "posted";
  const canConfirm = transaction.status === "pending";

  const loadError = accountsQuery.error ?? categoriesQuery.error;
  const hasBlockingError = accountsQuery.isError || categoriesQuery.isError;

  const handleEdit = () => {
    navigation.navigate("CreateTransactionV2", {
      type: transaction.type,
      isEditing: true,
      transaction: serializeFinanceTransaction(transaction),
    });
  };

  const handleDuplicate = () => {
    const draft = buildDuplicateTransactionDraft(transaction);
    navigation.navigate("CreateTransactionV2", {
      type: draft.type,
      isEditing: false,
      transaction: serializeFinanceTransaction(draft),
    });
  };

  const changeStatus = async (nextStatus: TransactionStatus) => {
    if (!user?.uid) return;
    try {
      await updateTransactionMutation.mutateAsync({
        transactionId: transaction.id,
        patch: { status: nextStatus },
      });
      setTransaction((prev) => ({ ...prev, status: nextStatus }));
    } catch (error) {
      console.error("Error al cambiar el estado de la transacción:", error);
      Alert.alert("Error", "No se pudo actualizar el estado. Inténtalo de nuevo.");
    }
  };

  const handleConfirm = () => {
    changeStatus("posted");
  };

  const handleVoid = () => {
    Alert.alert(
      "Anular transacción",
      "Esta acción no se puede deshacer. La transacción dejará de contar en balances y presupuestos, pero se conserva en el historial.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Anular", style: "destructive", onPress: () => changeStatus("void") },
      ]
    );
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
      <FlexBox style={styles.card}>
        <FlexBox style={styles.badgeRow}>
          <View style={styles.typeBadge}>
            <Typography.P4.Regular styles={{ color: colors.textsAndIcons.main }}>
              {TYPE_LABELS[transaction.type]}
            </Typography.P4.Regular>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[transaction.status] }]}>
            <Typography.P4.Regular styles={{ color: colors.textsAndIcons.onColor }}>
              {STATUS_LABELS[transaction.status]}
            </Typography.P4.Regular>
          </View>
        </FlexBox>

        <Typography.H3
          styles={{
            color: amountColor,
            textDecorationLine: transaction.status === "void" ? "line-through" : "none",
          }}
        >
          {amountPrefix}
          {formatMoney(transaction.amountMinor, transaction.currency)}
        </Typography.H3>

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
        <DetailRow label="Fecha" value={transaction.occurredAt.toLocaleString()} />
        <DetailRow label="Autor" value={authorLabel} />
        {transaction.payee ? <DetailRow label="Comercio/pagador" value={transaction.payee} /> : null}
        {transaction.note ? <DetailRow label="Nota" value={transaction.note} /> : null}
        {linkedEntityLabel ? <DetailRow label="Entidad relacionada" value={linkedEntityLabel} /> : null}
      </FlexBox>

      <FlexBox style={styles.actions}>
        {canConfirm && (
          <AppButton
            title={updateTransactionMutation.isPending ? "Confirmando..." : "Confirmar"}
            onPress={handleConfirm}
            disabled={updateTransactionMutation.isPending}
            variant="contained"
          />
        )}
        {canEdit && (
          <AppButton title="Editar" onPress={handleEdit} variant="outlined" />
        )}
        <AppButton title="Duplicar" onPress={handleDuplicate} variant="outlined" />
        {canVoid && (
          <AppButton
            title={updateTransactionMutation.isPending ? "Anulando..." : "Anular"}
            onPress={handleVoid}
            disabled={updateTransactionMutation.isPending}
            variant="text-icon"
            nameIcon="block"
            textAndIconColor={colors.error.main}
          />
        )}
      </FlexBox>
    </ScrollView>
  );
};

const DetailRow = ({ label, value }: { label: string; value: string }) => (
  <FlexBox style={styles.detailRow}>
    <Typography.P4.Regular styles={{ color: colors.textsAndIcons.dark }}>
      {label}
    </Typography.P4.Regular>
    <Typography.H6.Regular>{value}</Typography.H6.Regular>
  </FlexBox>
);

export default TransactionDetailV2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  content: {
    padding: 24,
    paddingBottom: 50,
    gap: 24,
  },
  card: {
    gap: 16,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
  },
  typeBadge: {
    backgroundColor: colors.backgrounds.medium,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  detailRow: {
    gap: 2,
  },
  actions: {
    gap: 12,
  },
});
