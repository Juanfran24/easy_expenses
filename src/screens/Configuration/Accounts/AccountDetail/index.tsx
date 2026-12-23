import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { DetailAction, DetailScene, detailStyles } from "@/src/components/DetailScene";
import { FilterChip } from "@/src/components/FilterChip";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { BottomSheet } from "@/src/components/BottomSheet";
import EmptyState from "@/src/components/EmptyState";
import ErrorState from "@/src/components/ErrorState";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { RootStackParamList } from "@/src/navigation";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import {
  ACCOUNT_TYPE_LABELS,
  calculateAccountBalance,
  isAccountArchived,
  isUnassignedAccount,
  transactionsForAccount,
  useAccounts,
  useUpdateAccount,
} from "@/src/features/accounts";
import {
  resolvePeriodRange,
  TRANSACTION_PERIOD_OPTIONS,
  TransactionPeriodPreset,
  useTransactions,
} from "@/src/features/transactions";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { useActiveSpace } from "@/src/features/spaces";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";
import { Navigation } from "@/src/utils";

type AccountDetailRouteProp = RouteProp<RootStackParamList, "AccountDetail">;

const formatOccurredAt = (date: Date): string =>
  new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" }).format(date);

// Fila mínima local — NO es el `TransactionListItem` financiero del anexo
// §6.2 (esa primitiva reutilizable, con segmentos/chips completos, es
// alcance explícito de U-05.2 "Lista de Movimientos"). Aquí solo se
// necesita mostrar el historial filtrado por cuenta que pide §8.3.
const HistoryRow = ({ transaction, accountId }: { transaction: FinanceTransaction; accountId: string }) => {
  const money = useMoneyFormat();
  const isTransferOut = transaction.type === "transfer" && transaction.sourceAccountId === accountId;
  const isIncoming = transaction.type === "income" || (transaction.type === "transfer" && !isTransferOut);
  const sign = isIncoming ? "+" : "-";
  const amountColor = isIncoming ? color.positive : color.negative;
  const label =
    transaction.type === "transfer"
      ? isTransferOut
        ? "Transferencia enviada"
        : "Transferencia recibida"
      : transaction.payee || (transaction.type === "income" ? "Ingreso" : "Gasto");

  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing[12], paddingVertical: spacing[12] }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Typography.BodyMedium numberOfLines={1}>{label}</Typography.BodyMedium>
        <Typography.Caption styles={{ color: color.textMuted }}>
          {formatOccurredAt(transaction.occurredAt)}
          {transaction.note ? ` · ${transaction.note}` : ""}
        </Typography.Caption>
      </View>
      <Typography.BodyMedium styles={{ color: amountColor }}>
        {sign}
        {money(transaction.amountMinor, transaction.currency)}
      </Typography.BodyMedium>
    </View>
  );
};

// Anexo §8.3 (detalle): saldo actual y periodo, "Registrar movimiento" y
// "Transferir", historial filtrado por cuenta, editar/archivar en menú
// secundario.
const AccountDetail = () => {
  const money = useMoneyFormat();
  const navigation = Navigation();
  const route = useRoute<AccountDetailRouteProp>();
  const { accountId } = route.params;
  const { activeSpace } = useActiveSpace();
  const canWrite = !!activeSpace && activeSpace.role !== "viewer";

  const { data: accounts = [], isLoading: isLoadingAccounts, isError: isAccountsError, refetch: refetchAccounts } =
    useAccounts();
  const { data: transactions = [], isLoading: isLoadingTransactions } = useTransactions();
  const updateAccountMutation = useUpdateAccount();

  const [period, setPeriod] = useState<TransactionPeriodPreset>("all");
  const [menuVisible, setMenuVisible] = useState(false);
  const [confirmArchiveVisible, setConfirmArchiveVisible] = useState(false);
  if (!canWrite && menuVisible) setMenuVisible(false);
  if (!canWrite && confirmArchiveVisible) setConfirmArchiveVisible(false);

  const account = accounts.find((entry) => entry.id === accountId);

  const history = useMemo(() => {
    if (!account) return [];
    const range = resolvePeriodRange(period);
    return transactionsForAccount(transactions, accountId).filter((transaction) => {
      if (range.startAt && transaction.occurredAt < range.startAt) return false;
      if (range.endAt && transaction.occurredAt > range.endAt) return false;
      return true;
    });
  }, [account, transactions, accountId, period]);

  if (isAccountsError) {
    return (
      <ScreenScaffold>
        <AppTopBar title="Cuenta" onBack={() => navigation.goBack()} />
        <ErrorState message="No pudimos cargar esta cuenta." onRetry={() => refetchAccounts()} />
      </ScreenScaffold>
    );
  }

  if (isLoadingAccounts) {
    return (
      <ScreenScaffold>
        <AppTopBar title="Cuenta" onBack={() => navigation.goBack()} />
        <View style={{ marginTop: spacing[24], gap: spacing[12] }}>
          <Skeleton height={32} borderRadius={8} />
          <Skeleton height={72} borderRadius={12} />
        </View>
      </ScreenScaffold>
    );
  }

  // Carga terminó sin error pero el id no resolvió ninguna cuenta (ruta con
  // un `accountId` obsoleto/inválido) — distinto de seguir cargando: sin
  // esto, la pantalla se quedaría mostrando el skeleton para siempre.
  if (!account) {
    return (
      <ScreenScaffold>
        <AppTopBar title="Cuenta" onBack={() => navigation.goBack()} />
        <ErrorState message="No encontramos esta cuenta." onRetry={() => refetchAccounts()} />
      </ScreenScaffold>
    );
  }

  const archived = isAccountArchived(account);
  const protectedAccount = isUnassignedAccount(account);
  const canManage = canWrite && !protectedAccount;
  const balanceMinor = calculateAccountBalance(account, transactions);

  const handleEdit = () => {
    if (!canManage) return;
    setMenuVisible(false);
    navigation.navigate("CreateAccount", {
      account: {
        id: account.id,
        name: account.name,
        type: account.type,
        color: account.color,
        openingBalanceMinor: account.openingBalanceMinor,
        includeInTotal: account.includeInTotal,
        sortOrder: account.sortOrder,
      },
    });
  };

  const handleArchiveToggle = async () => {
    if (!canManage) return;
    try {
      await updateAccountMutation.mutateAsync({
        accountId: account.id,
        patch: { archivedAt: archived ? null : new Date() },
      });
    } finally {
      setConfirmArchiveVisible(false);
    }
  };

  return (
    <DetailScene
      title={account.name}
      onBack={() => navigation.goBack()}
      onMore={canManage ? () => setMenuVisible(true) : undefined}
      moreLabel="Más opciones de la cuenta"
      hero={
        <>
          <Typography.Caption styles={detailStyles.eyebrow}>
            {ACCOUNT_TYPE_LABELS[account.type]}
            {archived ? " · Archivada" : ""}
          </Typography.Caption>
          <Typography.Figure styles={detailStyles.amount}>{money(balanceMinor, account.currency)}</Typography.Figure>
          {canWrite ? (
            <View style={detailStyles.actions}>
              <DetailAction icon="plus" label="Registrar movimiento" onPress={() => navigation.navigate("CreateTransactionV2", undefined)} />
              <DetailAction icon="repeat" label="Transferir" onPress={() => navigation.navigate("AccountTransfer", { sourceAccountId: account.id })} />
            </View>
          ) : null}
        </>
      }
    >
      <View style={detailStyles.section}>
      <Typography.TitleMedium>Historial</Typography.TitleMedium>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[8] }}>
        {TRANSACTION_PERIOD_OPTIONS.map((option) => (
          <FilterChip
            key={option.value}
            label={option.label}
            selected={period === option.value}
            onPress={() => setPeriod(option.value)}
          />
        ))}
      </View>

      {isLoadingTransactions ? (
        <View style={{ gap: spacing[12] }}>
          <Skeleton height={48} borderRadius={8} />
          <Skeleton height={48} borderRadius={8} />
        </View>
      ) : history.length === 0 ? (
        <EmptyState icon="receipt-long" title="Sin movimientos en este periodo." />
      ) : (
        history.map((transaction) => (
          <HistoryRow key={transaction.id} transaction={transaction} accountId={account.id} />
        ))
      )}
      </View>

      {canManage ? <BottomSheet visible={menuVisible} onClose={() => setMenuVisible(false)} title="Más opciones">
        <View style={{ paddingHorizontal: spacing[20], paddingBottom: spacing[20], gap: spacing[12] }}>
          <AppButton title="Editar cuenta" variant="secondary" onPress={handleEdit} />
          <AppButton
            title={archived ? "Restaurar cuenta" : "Archivar cuenta"}
            variant="destructive"
            onPress={() => {
              setMenuVisible(false);
              setConfirmArchiveVisible(true);
            }}
          />
        </View>
      </BottomSheet> : null}

      <ConfirmDialog
        visible={canManage && confirmArchiveVisible}
        title={archived ? "Restaurar cuenta" : "Archivar cuenta"}
        message={
          archived
            ? `"${account.name}" volverá a estar disponible para elegir.`
            : `"${account.name}" dejará de estar disponible para elegir en cuentas nuevas o movimientos futuros. La cuenta sigue siendo visible en el historial.`
        }
        confirmLabel={archived ? "Restaurar" : "Archivar"}
        tone={archived ? "default" : "destructive"}
        loading={updateAccountMutation.isPending}
        onConfirm={handleArchiveToggle}
        onCancel={() => setConfirmArchiveVisible(false)}
      />
    </DetailScene>
  );
};

export default AccountDetail;
