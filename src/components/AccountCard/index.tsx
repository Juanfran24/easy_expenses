import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import StatusBadge from "../StatusBadge";
import { color, getContrastRatio } from "@/src/shared/theme/colors";
import { darkTheme } from "@/src/shared/theme/semantic";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { AccountType } from "@/src/models/Account";
import { CurrencyCode, describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";

type MaterialIconName = keyof typeof MaterialIcons.glyphMap;

export const ACCOUNT_TYPE_ICONS: Record<AccountType, MaterialIconName> = {
  cash: "payments",
  checking: "account-balance",
  savings: "savings",
  wallet: "account-balance-wallet",
};

interface AccountCardProps {
  name: string;
  type: AccountType;
  typeLabel: string;
  balanceMinor: number;
  currency: CurrencyCode;
  includeInTotal: boolean;
  archived: boolean;
  accountColor?: string;
  onPress: () => void;
  testID?: string;
}

// Primer consumidor real de `getContrastRatio` (U-04.1 la dejó sin uso):
// el color de la cuenta es libre (paleta de 8 tonos, uno de ellos casi
// blanco), así que el ícono no puede fijarse siempre en blanco como hacía
// la fila legada — se elige el tinte con mejor contraste real contra ese
// fondo, entre los dos ya definidos por el tema (onBrand/textPrimary).
const resolveIconTint = (backgroundHex: string): string => {
  const contrastWithOnBrand = getContrastRatio(backgroundHex, color.onBrand);
  const contrastWithTextPrimary = getContrastRatio(backgroundHex, color.textPrimary);
  return contrastWithOnBrand >= contrastWithTextPrimary ? color.onBrand : color.textPrimary;
};

// Anexo §6.2: "Nombre, tipo, saldo y estado archivado" / acción "Ver
// historial o transferir" — la tarjeta entera navega al detalle (única
// acción), Transferir vive dentro de esa pantalla, no aquí.
export const AccountCard = ({
  name,
  type,
  typeLabel,
  balanceMinor,
  currency,
  includeInTotal,
  archived,
  accountColor,
  onPress,
  testID,
}: AccountCardProps) => {
  const money = useMoneyFormat();
  const iconBackground = accountColor ?? darkTheme.colors.brandSubtle;
  const iconTint = resolveIconTint(iconBackground);
  const balance = money(balanceMinor, currency);
  const status = archived ? "Archivada" : includeInTotal ? undefined : "No incluida en el total";
  // The label replaces everything inside the card, so it repeats what the card shows.
  const accessibilityLabel = describeMaskedMoney([`Ver detalle de ${name}`, balance, typeLabel, status].filter(Boolean).join(". "));

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Abre el historial y las acciones de la cuenta"
      style={({ pressed }) => [styles.card, pressed && styles.pressedOpacity]}
    >
      <View style={[styles.iconCircle, { backgroundColor: iconBackground }]}>
        <MaterialIcons name={ACCOUNT_TYPE_ICONS[type]} size={20} color={iconTint} />
      </View>
      <View style={styles.body}>
        <View style={styles.row}>
          <Typography.BodyLarge numberOfLines={1} styles={styles.name}>
            {name}
          </Typography.BodyLarge>
          <Typography.BodyLarge styles={{ color: color.textPrimary }}>
            {balance}
          </Typography.BodyLarge>
        </View>
        <View style={styles.row}>
          <Typography.Caption styles={{ color: color.textMuted }}>{typeLabel}</Typography.Caption>
          {!status ? null : archived ? (
            <StatusBadge label={status} tone="neutral" icon="archive" />
          ) : (
            <Typography.Caption styles={{ color: color.textMuted }}>{status}</Typography.Caption>
          )}
        </View>
      </View>
    </Pressable>
  );
};

export default AccountCard;

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
    backgroundColor: darkTheme.colors.surfaceCard,
    borderColor: darkTheme.colors.borderSubtle,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    padding: spacing[12],
  },
  pressedOpacity: {
    opacity: 0.7,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    flex: 1,
    gap: spacing[4],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[8],
  },
  name: {
    flex: 1,
    color: color.textPrimary,
  },
});
