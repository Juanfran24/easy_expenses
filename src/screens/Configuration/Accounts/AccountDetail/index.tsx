import React, { useCallback, useMemo, useState } from "react";
import { formatDay } from "@/src/utils/dateFormat";
import { FlatList, ListRenderItemInfo, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AppDialog } from "@/src/components/AppDialog";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { DetailAction, detailStyles } from "@/src/components/DetailScene";
import { FilterChip } from "@/src/components/FilterChip";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { BottomSheet } from "@/src/components/BottomSheet";
import EmptyState from "@/src/components/EmptyState";
import ErrorState from "@/src/components/ErrorState";
import Skeleton from "@/src/components/Skeleton";
import StatusBadge from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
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
import { immersiveChrome, immersiveGradient } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import { Navigation, summarizeLoad } from "@/src/utils";

type AccountDetailRouteProp = RouteProp<RootStackParamList, "AccountDetail">;

// Fila mínima local — NO es el `TransactionListItem` financiero del anexo
// §6.2 (esa primitiva reutilizable, con segmentos/chips completos, es
// alcance explícito de U-05.2 "Lista de Movimientos"). Aquí solo se
// necesita mostrar el historial filtrado por cuenta que pide §8.3.
const HistoryRow = ({ transaction, accountId, timezone }: { transaction: FinanceTransaction; accountId: string; timezone?: string }) => {
  const money = useMoneyFormat();
  const isTransferOut = transaction.type === "transfer" && transaction.sourceAccountId === accountId;
  const isIncoming = transaction.type === "income" || (transaction.type === "transfer" && !isTransferOut);
  const sign = isIncoming ? "+" : "-";
  // Un movimiento anulado no cuenta en el saldo.
  const isVoid = transaction.status === "void";
  const amountColor = isVoid ? color.textMuted : isIncoming ? color.positive : color.negative;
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
          {formatDay(transaction.occurredAt, timezone)}
          {transaction.note ? ` · ${transaction.note}` : ""}
        </Typography.Caption>
        {isVoid ? <StatusBadge label="Anulado" tone="negative" icon="block" /> : null}
      </View>
      <Typography.BodyMedium styles={{ color: amountColor }}>
        {sign}
        {money(transaction.amountMinor, transaction.currency)}
      </Typography.BodyMedium>
    </View>
  );
};

// Anexo §8.3 (detalle): saldo actual y periodo, "Registrar movimiento" (que
// también transfiere), historial filtrado por cuenta, editar/archivar en menú
// secundario.
const AccountDetail = () => {
  const money = useMoneyFormat();
  const navigation = Navigation();
  const route = useRoute<AccountDetailRouteProp>();
  const { accountId } = route.params;
  const { activeSpace } = useActiveSpace();
  const canWrite = !!activeSpace && activeSpace.role !== "viewer";

  const accountsQuery = useAccounts();
  const { data: accounts = [], refetch: refetchAccounts } = accountsQuery;
  const transactionsQuery = useTransactions();
  const { data: transactions = [] } = transactionsQuery;
  const { blockingMessage, isInitialLoading } = summarizeLoad([accountsQuery, transactionsQuery]);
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

  const timezone = activeSpace?.space.timezone;
  const renderRow = useCallback(
    ({ item }: ListRenderItemInfo<FinanceTransaction>) => (
      <View style={styles.row}>
        <HistoryRow transaction={item} accountId={accountId} timezone={timezone} />
      </View>
    ),
    [accountId, timezone]
  );

  if (blockingMessage) {
    return (
      <ScreenScaffold>
        <AppTopBar title="Cuenta" onBack={() => navigation.goBack()} />
        <ErrorState message={blockingMessage} onRetry={() => { void refetchAccounts(); void transactionsQuery.refetch(); }} />
      </ScreenScaffold>
    );
  }

  if (isInitialLoading) {
    return (
      <ScreenScaffold>
        <AppTopBar title="Cuenta" onBack={() => navigation.goBack()} />
        <View style={{ marginTop: spacing[24], gap: spacing[12] }}>
          <Skeleton height={32} borderRadius={12} />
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
      setConfirmArchiveVisible(false);
    } catch (error) {
      setConfirmArchiveVisible(false);
      if (error instanceof UnconfirmedWriteError) return AppDialog.alert("Cambio sin confirmar", error.message);
      AppDialog.alert(
        archived ? "No se pudo restaurar la cuenta" : "No se pudo archivar la cuenta",
        "La cuenta sigue como estaba. Revisa tu conexión e inténtalo de nuevo."
      );
    }
  };

  return (
    <ScreenScaffold
      contentContainerStyle={styles.screen}
      background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}
    >
      <FlatList
        data={history}
        keyExtractor={(transaction) => transaction.id}
        renderItem={renderRow}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Volver" style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                <Feather name="arrow-left" size={22} color={color.textPrimary} />
              </Pressable>
              <Typography.TitleMedium accessibilityRole="header" styles={styles.headerTitle}>{account.name}</Typography.TitleMedium>
              {canManage ? (
                <Pressable onPress={() => setMenuVisible(true)} accessibilityRole="button" accessibilityLabel="Más opciones de la cuenta" style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                  <Feather name="more-horizontal" size={22} color={color.textPrimary} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.hero}>
              <Typography.Caption styles={detailStyles.eyebrow}>
                {ACCOUNT_TYPE_LABELS[account.type]}
                {archived ? " · Archivada" : ""}
              </Typography.Caption>
              <Typography.Figure styles={detailStyles.amount}>{money(balanceMinor, account.currency)}</Typography.Figure>
              {canWrite ? (
                <View style={detailStyles.actions}>
                  <DetailAction icon="plus" label="Registrar movimiento" onPress={() => navigation.navigate("CreateTransactionV2", archived ? undefined : { accountId: account.id })} />
                </View>
              ) : null}
            </View>
            <View style={styles.surfaceTop}>
              <Typography.TitleMedium accessibilityRole="header">Historial</Typography.TitleMedium>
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
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.row}>
            <EmptyState icon="receipt-long" title="Sin movimientos en este periodo." />
          </View>
        }
        ListFooterComponent={<View style={styles.surfaceEnd} />}
        ListFooterComponentStyle={styles.surfaceFill}
      />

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
            ? `Podrás volver a elegir «${account.name}».`
            : `Ya no podrás elegir «${account.name}» en movimientos nuevos. Los anteriores no cambian.`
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

// Mismas medidas que DetailScene: esa escena pone su contenido en un
// ScrollView, y dentro de uno la lista pintaría todas las filas.
const styles = StyleSheet.create({
  screen: { paddingHorizontal: 0 },
  list: { flexGrow: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 8, paddingHorizontal: 16, paddingVertical: 8 },
  headerButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: immersiveChrome.surface, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, color: color.textPrimary },
  hero: { alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 32 },
  surfaceTop: { backgroundColor: color.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingTop: 24, gap: 12 },
  row: { backgroundColor: color.canvas, paddingHorizontal: 24, paddingTop: 12 },
  surfaceFill: { flexGrow: 1, backgroundColor: color.canvas },
  surfaceEnd: { height: 40 },
  pressed: { opacity: 0.6 },
});
