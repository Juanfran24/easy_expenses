import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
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
  calculateAccountBalance,
  calculateSpaceBalance,
  groupAccountsByType,
  isAccountArchived,
  useAccounts,
} from "@/src/features/accounts";
import { useTransactions } from "@/src/features/transactions";
import { formatMoney } from "@/src/domain/money";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";
import { Navigation } from "@/src/utils";

// Anexo §8.3: total del espacio, cuentas activas agrupadas por tipo, CTA
// "Agregar cuenta" y archivadas fuera de la lista principal (accesibles con
// un filtro). Reordenar manualmente por flechas (pantalla legada) se retira
// a propósito: el anexo ofrece "agrupadas por tipo" como alternativa a "en
// orden definido por el usuario" y el contrato de `AccountCard` (§6.2) solo
// define una acción por tarjeta — decisión confirmada con el usuario.
const Accounts = () => {
  const navigation = Navigation();
  const { activeSpace } = useActiveSpace();
  const { data: accounts = [], isLoading, isError, refetch } = useAccounts();
  // Balance real (S-04.5): el saldo inicial ya no basta una vez que existen
  // transacciones v2 — `calculateAccountBalance`/`calculateSpaceBalance`
  // pliegan el historial completo del espacio sobre ese punto de partida.
  const { data: transactions = [] } = useTransactions();
  const [showArchived, setShowArchived] = useState(false);

  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const activeAccounts = accounts.filter((account) => !isAccountArchived(account));
  const archivedAccounts = accounts.filter(isAccountArchived);
  const visibleAccounts = showArchived ? archivedAccounts : activeAccounts;
  const groups = groupAccountsByType(visibleAccounts);
  const spaceBalanceMinor = calculateSpaceBalance(accounts, transactions);

  const openAccount = (accountId: string) => navigation.navigate("AccountDetail", { accountId });

  return (
    <ScreenScaffold scroll>
      <AppTopBar title="Cuentas" onBack={() => navigation.goBack()} activeSpaceSlot={<SpaceSwitcher />} />

      <View style={{ marginTop: spacing[16], marginBottom: spacing[20] }}>
        <Typography.Caption styles={{ color: color.textMuted }}>Total del espacio</Typography.Caption>
        <Typography.TitleLarge>{formatMoney(spaceBalanceMinor, currency)}</Typography.TitleLarge>
      </View>

      <FilterChip
        label="Archivadas"
        selected={showArchived}
        count={archivedAccounts.length}
        onPress={() => setShowArchived((current) => !current)}
        onClear={() => setShowArchived(false)}
        testID="filter-chip-archived"
      />

      {isError ? (
        <View style={{ marginTop: spacing[24] }}>
          <ErrorState message="No pudimos cargar tus cuentas." onRetry={() => refetch()} />
        </View>
      ) : isLoading ? (
        <View style={{ marginTop: spacing[24], gap: spacing[12] }}>
          <Skeleton height={72} borderRadius={12} />
          <Skeleton height={72} borderRadius={12} />
          <Skeleton height={72} borderRadius={12} />
        </View>
      ) : (
        <ScrollView style={{ marginTop: spacing[24] }} scrollEnabled={false}>
          {groups.map((group) => (
            <View key={group.type} style={{ marginBottom: spacing[24] }}>
              <Typography.LabelMedium styles={{ color: color.textMuted, marginBottom: spacing[12] }}>
                {group.label}
              </Typography.LabelMedium>
              <View style={{ gap: spacing[12] }}>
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
                description="Crea tu primera cuenta para empezar a ubicar tu dinero."
              />
            )
          ) : null}
        </ScrollView>
      )}

      <View style={{ marginTop: spacing[8], marginBottom: spacing[32] }}>
        <AppButton title="Agregar cuenta" onPress={() => navigation.navigate("CreateAccount", {})} />
      </View>
    </ScreenScaffold>
  );
};

export default Accounts;
