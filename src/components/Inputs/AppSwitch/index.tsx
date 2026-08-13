import React from "react";
import { Switch, SwitchProps } from "react-native";
import { FlexBetween } from "../../FlexBox/FlexBetween";
import Typography from "../../Typography";
import colors from "@/src/constants/colors";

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
        <Typography.H6.Light>{label}</Typography.H6.Light>
      )}
      <Switch
        {...props}
        value={value}
        trackColor={{
          false: colors.backgrounds.light,
          true: colors.primary.main,
        }}
        thumbColor={value ? colors.backgrounds.primary : colors.textsAndIcons.dark}
      />
      {label && labelPosition === "right" && (
        <Typography.H6.Light>{label}</Typography.H6.Light>
      )}
    </FlexBetween>
  );
};

export default AppSwitch;
