import React from "react";
import { Switch, SwitchProps } from "react-native";
import { FlexBetween } from "../../FlexBox/FlexBetween";
import Typography from "../../Typography";
import { darkTheme } from "@/src/shared/theme/semantic";

interface AppSwitchProps extends SwitchProps {
  label: string;
  labelPosition?: "left" | "right";
}

// S-04.4: sin consumidores hasta esta sesión (primer uso real: `includeInTotal`
// en el formulario de cuentas). El componente mantenía su propio estado
// interno e ignoraba `value`/`onValueChange` recibidos por props — no era
// utilizable como componente controlado. Ahora `value` viene siempre del
// padre, igual que cualquier otro input de este directorio (AppTextInput,
// AppSelect).
const AppSwitch: React.FC<AppSwitchProps> = ({
  label,
  labelPosition = "left",
  value,
  ...props
}) => {
  return (
    <FlexBetween>
      {label && labelPosition === "left" && (
        <Typography.BodyMedium styles={{ flex: 1, color: darkTheme.colors.textSecondary }}>{label}</Typography.BodyMedium>
      )}
      {/* OFF: el token con más diferencia frente a ON entre los que dan 3:1 sobre todos los fondos (WCAG 1.4.11). */}
      <Switch
        {...props}
        value={value}
        accessibilityLabel={label}
        trackColor={{
          false: darkTheme.colors.textPrimary,
          true: darkTheme.colors.brandPrimary,
        }}
        ios_backgroundColor={darkTheme.colors.textPrimary}
        thumbColor={darkTheme.colors.textInverse}
      />
      {label && labelPosition === "right" && (
        <Typography.BodyMedium styles={{ flex: 1, color: darkTheme.colors.textSecondary }}>{label}</Typography.BodyMedium>
      )}
    </FlexBetween>
  );
};

export default AppSwitch;
