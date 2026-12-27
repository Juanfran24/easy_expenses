import React from "react";
import { StyleSheet, View } from "react-native";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { StatusBadge } from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import type { Bank } from "@/src/features/bank-alerts/detection/banks";
import { darkTheme } from "@/src/shared/theme/semantic";

const TRIAL = "En pruebas";

type BankListProps = {
  /** The installed ones. */
  banks: Bank[];
  /** Packages; may include banks that are not installed now. */
  chosen: string[];
  disabled: boolean;
  onChange: (packageName: string, chosen: boolean) => void;
};

/** One switch per installed bank, for the disclosure and for the channel once it is on. */
export function BankList({ banks, chosen, disabled, onChange }: BankListProps) {
  if (banks.length === 0) {
    return (
      <Typography.BodyMedium>
        No encontramos en tu teléfono ninguna de las apps bancarias compatibles.
      </Typography.BodyMedium>
    );
  }
  return (
    <View style={styles.list}>
      <Typography.LabelLarge accessibilityRole="header">Elige tus bancos</Typography.LabelLarge>
      {banks.map(({ packageName, name, trial }) => (
        <View key={packageName}>
          <AppSwitch label={name} accessibilityLabel={trial ? `${name}, ${TRIAL}` : name}
            value={chosen.includes(packageName)} disabled={disabled} style={styles.touchTarget}
            onValueChange={(value) => onChange(packageName, value)} />
          {trial ? (
            // Already in the name of the switch.
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <StatusBadge label={TRIAL} tone="neutral" icon="science" />
            </View>
          ) : null}
        </View>
      ))}
      {banks.some(({ trial }) => trial) ? (
        <Typography.BodyMedium styles={styles.muted}>
          Los bancos en pruebas pueden no detectar todos los movimientos.
        </Typography.BodyMedium>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  touchTarget: { minWidth: 48, minHeight: 48 },
  muted: { color: darkTheme.colors.textMuted },
});
