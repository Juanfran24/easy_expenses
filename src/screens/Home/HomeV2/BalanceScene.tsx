import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { CurrencyCode, describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { darkTheme, immersiveChrome, immersiveGradient } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;
export const homeArt = {
  background: immersiveGradient,
  accent: colors.brandPrimary,
  foreground: colors.textPrimary,
  secondary: colors.textSecondary,
  glass: immersiveChrome.surface,
  glassBorder: immersiveChrome.border,
  ink: colors.textInverse,
};

interface BalanceSceneProps {
  balance: number;
  currency: CurrencyCode;
  accountCount: number;
  readOnly: boolean;
  onAccounts: () => void;
  onExpense: () => void;
  onIncome: () => void;
  onTransfer: () => void;
}

/** One focal value, with labelled native actions rather than decorative banking controls. */
export function BalanceScene({ balance, currency, accountCount, readOnly, onAccounts, onExpense, onIncome, onTransfer }: BalanceSceneProps) {
  const money = useMoneyFormat();
  const actions = [
    ...(!readOnly ? [
      { label: "Gasto", name: "north-east" as const, onPress: onExpense, primary: true },
      { label: "Ingreso", name: "south-west" as const, onPress: onIncome, primary: false },
      { label: "Transferir", name: "swap-horiz" as const, onPress: onTransfer, primary: false },
    ] : []),
    { label: "Cuentas", name: "account-balance-wallet" as const, onPress: onAccounts, primary: false },
  ];
  return <View style={styles.scene}>
    <View style={styles.balanceBlock}>
      <Typography.BodyMedium styles={styles.caption}>Saldo en cuentas</Typography.BodyMedium>
      <Typography.Display accessibilityLabel={describeMaskedMoney(`Saldo actual en cuentas, ${money(balance, currency)}`)} styles={styles.balance}>{money(balance, currency)}</Typography.Display>
      <Pressable onPress={onAccounts} accessibilityRole="button" accessibilityLabel="Ver todas las cuentas y sus saldos" style={({ pressed }) => [styles.accounts, pressed && styles.pressed]}>
        <Typography.Caption styles={styles.caption}>{accountCount} {accountCount === 1 ? "cuenta" : "cuentas"} · {currency}</Typography.Caption>
        <MaterialIcons name="chevron-right" size={16} color={homeArt.secondary} importantForAccessibility="no" />
      </Pressable>
    </View>
    <View style={styles.actions}>
      {actions.map((action) => <Pressable key={action.label} onPress={action.onPress} accessibilityRole="button" accessibilityLabel={action.label === "Gasto" ? "Registrar gasto" : action.label === "Ingreso" ? "Registrar ingreso" : action.label === "Transferir" ? "Transferir entre cuentas" : "Ver cuentas"} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <View style={[styles.circle, action.primary && styles.primary]} importantForAccessibility="no-hide-descendants"><MaterialIcons name={action.name} size={26} color={action.primary ? homeArt.ink : homeArt.foreground} /></View>
        <Typography.LabelMedium styles={styles.actionText}>{action.label}</Typography.LabelMedium>
      </Pressable>)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  scene: { paddingTop: 24, paddingBottom: 28, gap: 28 },
  balanceBlock: { alignItems: "center", gap: 8, paddingHorizontal: 8 },
  caption: { color: homeArt.secondary },
  balance: { color: homeArt.foreground, fontSize: 42, lineHeight: 56, letterSpacing: -1.6, textAlign: "center", fontVariant: ["tabular-nums"] },
  accounts: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, minHeight: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: homeArt.glass },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-evenly", gap: 12 },
  action: { alignItems: "center", gap: 10, minWidth: 60, maxWidth: 120 },
  circle: { width: 56, height: 56, borderRadius: 28, backgroundColor: homeArt.glass, borderWidth: 1, borderColor: homeArt.glassBorder, alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: homeArt.accent, borderColor: homeArt.accent },
  actionText: { color: homeArt.foreground, textAlign: "center", fontSize: 12 },
  pressed: { opacity: 0.65 },
});
