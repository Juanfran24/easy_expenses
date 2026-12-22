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
  accessibilityLabel = label,
  ...props
}) => {
  return (
    <FlexBetween>
      {label && labelPosition === "left" && (
        <Typography.BodyMedium styles={{ flex: 1, color: darkTheme.colors.textSecondary }}>{label}</Typography.BodyMedium>
      )}
      {/* El pulgar identifica el control (3:1, WCAG 1.4.11); la pista apagada va atenuada para que no parezca encendida. */}
      <Switch
        {...props}
        value={value}
        accessibilityLabel={accessibilityLabel}
        trackColor={{
          false: darkTheme.colors.borderDefault,
          true: darkTheme.colors.brandPrimary,
        }}
        ios_backgroundColor={darkTheme.colors.borderDefault}
        thumbColor={value ? darkTheme.colors.textInverse : darkTheme.colors.textPrimary}
      />
      {label && labelPosition === "right" && (
        <Typography.BodyMedium styles={{ flex: 1, color: darkTheme.colors.textSecondary }}>{label}</Typography.BodyMedium>
      )}
    </FlexBetween>
  );
};

export default AppSwitch;
