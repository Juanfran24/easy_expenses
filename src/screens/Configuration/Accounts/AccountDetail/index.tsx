import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { FilterChip } from "@/src/components/FilterChip";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { BottomSheet } from "@/src/components/BottomSheet";
import EmptyState from "@/src/components/EmptyState";
import ErrorState from "@/src/components/ErrorState";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { RootStackParamList } from "@/src/navigation";
import { formatMoney } from "@/src/domain/money";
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
        {formatMoney(transaction.amountMinor, transaction.currency)}
      </Typography.BodyMedium>
    </View>
  );
};

// Anexo §8.3 (detalle): saldo actual y periodo, "Registrar movimiento" y
// "Transferir", historial filtrado por cuenta, editar/archivar en menú
// secundario.
const AccountDetail = () => {
  const navigation = Navigation();
  const route = useRoute<AccountDetailRouteProp>();
  const { accountId } = route.params;

  const { data: accounts = [], isLoading: isLoadingAccounts, isError: isAccountsError, refetch: refetchAccounts } =
    useAccounts();
  const { data: transactions = [], isLoading: isLoadingTransactions } = useTransactions();
  const updateAccountMutation = useUpdateAccount();

  const [period, setPeriod] = useState<TransactionPeriodPreset>("all");
  const [menuVisible, setMenuVisible] = useState(false);
  const [confirmArchiveVisible, setConfirmArchiveVisible] = useState(false);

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
  const balanceMinor = calculateAccountBalance(account, transactions);

  const handleEdit = () => {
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
    <ScreenScaffold scroll>
      <AppTopBar
        title={account.name}
        onBack={() => navigation.goBack()}
        actions={
          protectedAccount
            ? []
            : [{ icon: "more-vert", onPress: () => setMenuVisible(true), accessibilityLabel: "Más opciones de la cuenta" }]
        }
      />

      <View style={{ marginTop: spacing[16], marginBottom: spacing[20] }}>
        <Typography.Caption styles={{ color: color.textMuted }}>
          {ACCOUNT_TYPE_LABELS[account.type]}
          {archived ? " · Archivada" : ""}
        </Typography.Caption>
        <Typography.TitleLarge>{formatMoney(balanceMinor, account.currency)}</Typography.TitleLarge>
      </View>

      <View style={{ flexDirection: "row", gap: spacing[12], marginBottom: spacing[24] }}>
        <View style={{ flex: 1 }}>
          <AppButton
            title="Registrar movimiento"
            variant="secondary"
            onPress={() => navigation.navigate("CreateTransactionV2", undefined)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <AppButton
            title="Transferir"
            onPress={() => navigation.navigate("AccountTransfer", { sourceAccountId: account.id })}
          />
        </View>
      </View>

      <Typography.TitleSmall styles={{ marginBottom: spacing[12] }}>Historial</Typography.TitleSmall>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[8], marginBottom: spacing[12] }}>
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

      <BottomSheet visible={menuVisible} onClose={() => setMenuVisible(false)} title="Más opciones">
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
      </BottomSheet>

      <ConfirmDialog
        visible={confirmArchiveVisible}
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
    </ScreenScaffold>
  );
};

export default AccountDetail;
