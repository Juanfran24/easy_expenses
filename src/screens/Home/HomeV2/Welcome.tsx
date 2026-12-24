import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import type { Account } from "@/src/models/Account";
import { darkTheme } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";

const { colors } = darkTheme;

type AccountPreset = Pick<Account, "name" | "type">;
const OPTIONS: { label: string; icon: React.ComponentProps<typeof MaterialIcons>["name"]; preset?: AccountPreset }[] = [
  { label: "Nequi", icon: "phone-android", preset: { name: "Nequi", type: "wallet" } },
  { label: "Bancolombia", icon: "account-balance", preset: { name: "Bancolombia", type: "savings" } },
  { label: "Efectivo", icon: "payments", preset: { name: "Efectivo", type: "cash" } },
  { label: "Otra cuenta", icon: "add" },
];

/** First day: Home has nothing to show until the person says where their money is. */
export function Welcome({ onAccount, onExpense }: {
  onAccount: (preset?: AccountPreset) => void;
  onExpense: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Typography.TitleLarge accessibilityRole="header">¿Dónde tienes tu plata?</Typography.TitleLarge>
        <Typography.BodyLarge styles={styles.hint}>Empieza por una. Después agregas las demás.</Typography.BodyLarge>
      </View>
      {OPTIONS.map(({ label, icon, preset }) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => onAccount(preset)}
          style={({ pressed }) => [styles.option, pressed && styles.pressed]}
        >
          <MaterialIcons name={icon} size={24} color={colors.brandPrimary} importantForAccessibility="no" />
          <Typography.LabelLarge styles={styles.label}>{label}</Typography.LabelLarge>
          <MaterialIcons name="chevron-right" size={24} color={colors.textPrimary} importantForAccessibility="no" />
        </Pressable>
      ))}
      <AppButton variant="text" title="Prefiero registrar un gasto primero" onPress={onExpense} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingTop: 44, paddingBottom: 100, gap: 10 },
  heading: { gap: spacing[8], marginBottom: spacing[12] },
  hint: { color: colors.textMuted },
  option: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
    paddingHorizontal: spacing[16],
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: 16,
    backgroundColor: colors.surfaceCard,
  },
  label: { flex: 1 },
  pressed: { opacity: 0.65 },
});
