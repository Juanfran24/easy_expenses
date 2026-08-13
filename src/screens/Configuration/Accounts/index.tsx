import { FlexBetween } from "@/src/components/FlexBox/FlexBetween";
import { FlexBox } from "@/src/components/FlexBox";
import Typography from "@/src/components/Typography";
import EmptyState from "@/src/components/EmptyState";
import ErrorState from "@/src/components/ErrorState";
import colors from "@/src/constants/colors";
import { Account } from "@/src/models/Account";
import { formatMoney } from "@/src/domain/money";
import {
  isAccountArchived,
  isUnassignedAccount,
  useAccounts,
  useUpdateAccount,
} from "@/src/features/accounts";
import { Navigation } from "@/src/utils";
import { MaterialIcons } from "@expo/vector-icons";
import React from "react";
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";

type MaterialIconName = React.ComponentProps<typeof MaterialIcons>["name"];

const ACCOUNT_TYPE_LABELS: Record<Account["type"], string> = {
  cash: "Efectivo",
  checking: "Cuenta bancaria",
  savings: "Ahorro",
  wallet: "Billetera digital",
};

const ACCOUNT_TYPE_ICONS: Record<Account["type"], MaterialIconName> = {
  cash: "payments",
  checking: "account-balance",
  savings: "savings",
  wallet: "account-balance-wallet",
};

// anexo §8.1/plan §9: listado + archivar (nunca eliminar). El selector puro
// de balance ya existe (features/accounts/balanceSelector, S-04.5), pero
// "Saldo por cuenta y total del espacio", "historial filtrado por cuenta" y
// "Transferir" siguen fuera de esta pantalla a propósito: sin transacciones
// v2 (PR-05) el selector solo tiene el saldo inicial como entrada, así que
// mostrarlo aquí sería redundante con el campo "Saldo inicial" de abajo, no
// un balance real. Lo único real hoy sigue siendo ese saldo INICIAL
// declarado al crear la cuenta, por eso se muestra así etiquetado.
const Accounts = () => {
  const navigation = Navigation();
  const { data: accounts = [], isLoading, isError, refetch } = useAccounts();
  const updateAccountMutation = useUpdateAccount();

  const sortedAccounts = [...accounts].sort((a, b) => a.sortOrder - b.sortOrder);

  const handleArchiveToggle = (account: Account) => {
    const archiving = !isAccountArchived(account);
    Alert.alert(
      archiving ? "Archivar cuenta" : "Restaurar cuenta",
      archiving
        ? `"${account.name}" dejará de estar disponible para elegir en cuentas nuevas o movimientos futuros. La cuenta sigue siendo visible aquí.`
        : `"${account.name}" volverá a estar disponible para elegir.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: archiving ? "Archivar" : "Restaurar",
          onPress: async () => {
            try {
              await updateAccountMutation.mutateAsync({
                accountId: account.id,
                patch: { archivedAt: archiving ? new Date() : null },
              });
            } catch (error) {
              console.error("Error al archivar la cuenta:", error);
              Alert.alert("Error", "No se pudo actualizar la cuenta");
            }
          },
        },
      ]
    );
  };

  const handleMove = async (account: Account, direction: "up" | "down") => {
    const index = sortedAccounts.findIndex((a) => a.id === account.id);
    const swapWith = sortedAccounts[direction === "up" ? index - 1 : index + 1];
    if (!swapWith) return;

    try {
      await Promise.all([
        updateAccountMutation.mutateAsync({
          accountId: account.id,
          patch: { sortOrder: swapWith.sortOrder },
        }),
        updateAccountMutation.mutateAsync({
          accountId: swapWith.id,
          patch: { sortOrder: account.sortOrder },
        }),
      ]);
    } catch (error) {
      console.error("Error al reordenar las cuentas:", error);
      Alert.alert("Error", "No se pudo reordenar la cuenta");
    }
  };

  if (isError) {
    return (
      <View style={styles.container}>
        <ErrorState message="No pudimos cargar tus cuentas." onRetry={() => refetch()} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <FlexBox style={{ padding: 16, gap: 12 }}>
        {sortedAccounts.map((account, index) => {
          const archived = isAccountArchived(account);
          const unassigned = isUnassignedAccount(account);

          return (
            <TouchableOpacity
              key={account.id}
              disabled={unassigned}
              onPress={() =>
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
                })
              }
              style={styles.row}
            >
              <FlexBetween>
                <FlexBox style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: account.color ?? colors.backgrounds.light },
                    ]}
                  >
                    <MaterialIcons
                      name={ACCOUNT_TYPE_ICONS[account.type]}
                      size={20}
                      color={colors.textsAndIcons.onColor}
                    />
                  </View>
                  <FlexBox style={{ flex: 1, gap: 4 }}>
                    <Typography.H6.Regular
                      styles={archived ? { color: colors.textsAndIcons.dark } : undefined}
                    >
                      {account.name}
                    </Typography.H6.Regular>
                    <Typography.P4.Regular styles={{ color: colors.textsAndIcons.dark }}>
                      {ACCOUNT_TYPE_LABELS[account.type]} · Saldo inicial{" "}
                      {formatMoney(account.openingBalanceMinor, account.currency)}
                    </Typography.P4.Regular>
                    {archived && <Badge label="Archivada" />}
                  </FlexBox>
                </FlexBox>
                <FlexBox style={{ flexDirection: "row", alignItems: "center" }}>
                  <TouchableOpacity
                    disabled={index === 0}
                    onPress={() => handleMove(account, "up")}
                    style={styles.reorderButton}
                    accessibilityRole="button"
                    accessibilityLabel="Mover cuenta arriba"
                  >
                    <MaterialIcons
                      name="keyboard-arrow-up"
                      size={22}
                      color={index === 0 ? colors.borders.dark : colors.textsAndIcons.dark}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={index === sortedAccounts.length - 1}
                    onPress={() => handleMove(account, "down")}
                    style={styles.reorderButton}
                    accessibilityRole="button"
                    accessibilityLabel="Mover cuenta abajo"
                  >
                    <MaterialIcons
                      name="keyboard-arrow-down"
                      size={22}
                      color={
                        index === sortedAccounts.length - 1
                          ? colors.borders.dark
                          : colors.textsAndIcons.dark
                      }
                    />
                  </TouchableOpacity>
                  {!unassigned && (
                    <TouchableOpacity
                      onPress={() => handleArchiveToggle(account)}
                      style={styles.archiveButton}
                      accessibilityRole="button"
                      accessibilityLabel={archived ? "Restaurar cuenta" : "Archivar cuenta"}
                    >
                      <MaterialIcons
                        name={archived ? "unarchive" : "archive"}
                        size={22}
                        color={colors.textsAndIcons.dark}
                      />
                    </TouchableOpacity>
                  )}
                </FlexBox>
              </FlexBetween>
            </TouchableOpacity>
          );
        })}
      </FlexBox>
      {!isLoading && sortedAccounts.length === 0 && (
        <EmptyState
          icon="account-balance-wallet"
          title="Aún no tienes cuentas."
          description="Crea tu primera cuenta para empezar a ubicar tu dinero."
        />
      )}
      <View style={{ paddingHorizontal: 16, paddingBottom: 32 }}>
        <TouchableOpacity
          onPress={() => navigation.navigate("CreateAccount", {})}
          style={styles.newAccountButton}
        >
          <MaterialIcons name="add" size={20} color={colors.primary.main} />
          <Typography.H6.SemiBold styles={{ color: colors.primary.main }}>
            Nueva cuenta
          </Typography.H6.SemiBold>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

export default Accounts;

const Badge = ({ label, color }: { label: string; color?: string }) => (
  <View style={[styles.badge, color ? { borderColor: color } : null]}>
    <Typography.P4.Regular styles={{ color: color ?? colors.textsAndIcons.dark }}>
      {label}
    </Typography.P4.Regular>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  row: {
    backgroundColor: colors.backgrounds.medium,
    borderRadius: 10,
    padding: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  reorderButton: {
    padding: 4,
  },
  archiveButton: {
    padding: 8,
  },
  badge: {
    borderWidth: 1,
    borderColor: colors.borders.dark,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  newAccountButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.primary.main,
    borderRadius: 8,
    paddingVertical: 14,
  },
});
