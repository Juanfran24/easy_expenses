import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { AccountCard } from "@/src/components/AccountCard";
import { FilterChip } from "@/src/components/FilterChip";
import EmptyState from "@/src/components/EmptyState";
import ErrorState from "@/src/components/ErrorState";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
import { useActiveSpace } from "@/src/features/spaces";
import {
  ACCOUNT_TYPE_LABELS,
  accountsToShow,
  calculateAccountBalance,
  calculateSpaceBalance,
  groupAccountsByType,
  isAccountArchived,
  useAccounts,
} from "@/src/features/accounts";
import { useTransactions } from "@/src/features/transactions";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import { Navigation, summarizeLoad } from "@/src/utils";

const { colors } = darkTheme;

// Anexo §8.3: total del espacio, cuentas activas agrupadas por tipo, CTA
// "Agregar cuenta" y archivadas fuera de la lista principal (accesibles con
// un filtro). Reordenar manualmente por flechas (pantalla legada) se retira
// a propósito: el anexo ofrece "agrupadas por tipo" como alternativa a "en
// orden definido por el usuario" y el contrato de `AccountCard` (§6.2) solo
// define una acción por tarjeta — decisión confirmada con el usuario.
const Accounts = () => {
  const navigation = Navigation();
  const { activeSpace } = useActiveSpace();
  const canWrite = !!activeSpace && activeSpace.role !== "viewer";
  const accountsQuery = useAccounts();
  const { data: accounts = [] } = accountsQuery;
  // Balance real (S-04.5): el saldo inicial ya no basta una vez que existen
  // transacciones v2 — `calculateAccountBalance`/`calculateSpaceBalance`
  // pliegan el historial completo del espacio sobre ese punto de partida.
  const transactionsQuery = useTransactions();
  const { data: transactions = [] } = transactionsQuery;
  const { blockingMessage, isInitialLoading } = summarizeLoad([accountsQuery, transactionsQuery]);
  const money = useMoneyFormat();
  const [showArchived, setShowArchived] = useState(false);

  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const activeAccounts = accountsToShow(accounts, transactions).filter((account) => !isAccountArchived(account));
  const archivedAccounts = accounts.filter(isAccountArchived);
  const visibleAccounts = showArchived ? archivedAccounts : activeAccounts;
  const groups = groupAccountsByType(visibleAccounts);
  const spaceBalanceMinor = calculateSpaceBalance(accounts, transactions);
  const balanceLabel = money(spaceBalanceMinor, currency);
  const accountCount = activeAccounts.length;

  const openAccount = (accountId: string) => navigation.navigate("AccountDetail", { accountId });

  return (
    <ScreenScaffold
      scroll
      horizontalPadding={spacing[16]}
      contentContainerStyle={styles.screen}
      background={<LinearGradient colors={immersiveGradient} locations={[0, 0.38, 0.85]} style={StyleSheet.absoluteFill} />}
    >
      <ScreenBackHeader title="Cuentas" onBack={() => navigation.goBack()} />
      <SpaceSwitcher variant="home" onSwitch={() => setShowArchived(false)} />

      <View style={styles.balance}>
        <Typography.LabelMedium styles={styles.accent}>Saldo en cuentas</Typography.LabelMedium>
        {isInitialLoading || blockingMessage ? (
          <Typography.BodyMedium styles={styles.secondary}>
            {isInitialLoading ? "Cargando cuentas…" : "Saldo no disponible"}
          </Typography.BodyMedium>
        ) : (
          <>
            <Typography.Figure styles={styles.total}>{balanceLabel}</Typography.Figure>
            <Typography.Caption styles={styles.secondary}>
              {`${accountCount} ${accountCount === 1 ? "cuenta activa" : "cuentas activas"} · ${currency}`}
            </Typography.Caption>
          </>
        )}
      </View>

      <View style={styles.directory}>
        <View style={styles.heading}>
          <Typography.TitleMedium accessibilityRole="header" styles={styles.headingTitle}>
            {showArchived ? "Cuentas archivadas" : "Elige una cuenta"}
          </Typography.TitleMedium>
          {canWrite && !showArchived ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Agregar cuenta"
              onPress={() => navigation.navigate("CreateAccount", {})}
              style={({ pressed }) => [styles.add, pressed && styles.pressed]}
            >
              <Feather name="plus" size={18} color={colors.brandText} importantForAccessibility="no" />
              <Typography.LabelMedium styles={styles.accent}>Agregar</Typography.LabelMedium>
            </Pressable>
          ) : null}
        </View>
        {!showArchived && visibleAccounts.length > 0 ? (
          <Typography.BodyMedium styles={styles.secondary}>Consulta el saldo y los movimientos de cada cuenta.</Typography.BodyMedium>
        ) : null}

        {blockingMessage ? (
          <ErrorState message={blockingMessage} onRetry={() => { void accountsQuery.refetch(); void transactionsQuery.refetch(); }} />
        ) : isInitialLoading ? (
          <View style={styles.group}>
            <Skeleton height={72} borderRadius={12} />
            <Skeleton height={72} borderRadius={12} />
            <Skeleton height={72} borderRadius={12} />
          </View>
        ) : (
          <View style={styles.groups}>
            {groups.map((group) => (
              <View key={group.type} style={styles.group}>
                <Typography.LabelMedium styles={styles.secondary}>
                  {group.label}
                </Typography.LabelMedium>
                <View style={styles.cards}>
                  {group.accounts.map((account) => (
                    <AccountCard
                      key={account.id}
                      name={account.name}
                      type={account.type}
                      typeLabel={ACCOUNT_TYPE_LABELS[account.type]}
                      balanceMinor={calculateAccountBalance(account, transactions)}
                      currency={account.currency}
                      includeInTotal={account.includeInTotal}
                      archived={isAccountArchived(account)}
                      accountColor={account.color}
                      onPress={() => openAccount(account.id)}
                    />
                  ))}
                </View>
              </View>
            ))}
            {visibleAccounts.length === 0 ? (
              showArchived ? (
                <EmptyState icon="archive" title="No tienes cuentas archivadas." />
              ) : (
                <EmptyState
                  icon="account-balance-wallet"
                  title="Aún no tienes cuentas."
                  description={canWrite ? "Una cuenta es donde tienes dinero: efectivo, un banco o una billetera digital." : undefined}
                />
              )
            ) : null}
          </View>
        )}

        {archivedAccounts.length > 0 || showArchived ? (
          <View style={styles.archived}>
            <FilterChip
              label="Archivadas"
              selected={showArchived}
              count={archivedAccounts.length}
              onPress={() => setShowArchived((current) => !current)}
              onClear={() => setShowArchived(false)}
              testID="filter-chip-archived"
            />
          </View>
        ) : null}
      </View>
    </ScreenScaffold>
  );
};

export default Accounts;

const styles = StyleSheet.create({
  screen: { paddingBottom: spacing[24] },
  balance: {
    alignItems: "center",
    gap: spacing[6],
    paddingHorizontal: spacing[16],
    paddingVertical: spacing[32],
  },
  accent: { color: colors.brandText },
  total: { color: colors.textPrimary, textAlign: "center", fontVariant: ["tabular-nums"] },
  secondary: { color: colors.textSecondary },
  directory: {
    gap: spacing[16],
    borderRadius: 24,
    backgroundColor: colors.surfaceBase,
    padding: spacing[16],
  },
  heading: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing[8] },
  headingTitle: { flexGrow: 1, flexShrink: 1 },
  add: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[4],
    paddingHorizontal: spacing[12],
    borderRadius: 24,
    backgroundColor: colors.brandSubtle,
  },
  pressed: { opacity: 0.7 },
  groups: { gap: spacing[20] },
  group: { gap: spacing[8] },
  cards: { gap: spacing[8] },
  archived: { alignSelf: "flex-start" },
});
