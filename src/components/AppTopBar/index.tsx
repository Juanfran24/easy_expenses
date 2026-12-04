import React from "react";
import { StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { IconButton } from "../IconButton";
import { spacing } from "@/src/shared/theme/spacing";

export interface AppTopBarAction {
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
}

interface AppTopBarProps {
  title: string;
  // Sin handler → no se muestra el botón volver (pantalla raíz de un tab).
  onBack?: () => void;
  // U-04.4: el slot que U-04.2 dejó pendiente ahora aloja un elemento ya
  // completo — típicamente `<SpaceSwitcher />` (features/spaces/ui) — nunca
  // texto plano: un string suelto fuera de `<Text>` revienta en RN. Este
  // componente sigue sin conocer `features/spaces` (capa `shared` no debe
  // importar código de feature, anexo §10); la pantalla que arme el header
  // es quien compone `activeSpaceSlot={<SpaceSwitcher />}`.
  activeSpaceSlot?: React.ReactNode;
  actions?: AppTopBarAction[];
}

// Anexo §6.1: "Volver, título, espacio activo y acciones accesibles". No
// aplica su propio inset de safe-area-top — se asume montado dentro de
// `ScreenScaffold` (que sí la reserva) o como header nativo de navegación
// (que ya inserta la suya); aplicarla aquí también la contaría dos veces
// (mismo error ya documentado para el tab bar en navigation/bottomTab).
export const AppTopBar = ({ title, onBack, activeSpaceSlot, actions = [] }: AppTopBarProps) => {
  return (
    <View>
      <FlexBox style={styles.row}>
        <FlexBox style={styles.leading}>
          {onBack ? (
            <IconButton name="arrow-back" onPress={onBack} accessibilityLabel="Volver" />
          ) : null}
          <Typography.TitleMedium
            accessibilityRole="header"
            numberOfLines={1}
            styles={[styles.title, !onBack && styles.noBackPadding]}
          >
            {title}
          </Typography.TitleMedium>
        </FlexBox>
        {actions.length > 0 ? (
          <FlexBox style={styles.actions}>
            {actions.map((action) => (
              <IconButton
                key={action.accessibilityLabel}
                name={action.icon}
                onPress={action.onPress}
                accessibilityLabel={action.accessibilityLabel}
                accessibilityHint={action.accessibilityHint}
              />
            ))}
          </FlexBox>
        ) : null}
      </FlexBox>
      {activeSpaceSlot ? <View style={styles.spaceRow}>{activeSpaceSlot}</View> : null}
    </View>
  );
};

export default AppTopBar;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
    paddingHorizontal: spacing[8],
  },
  leading: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: spacing[8],
  },
  title: { flexShrink: 1 },
  spaceRow: { alignSelf: "stretch" },
  noBackPadding: {
    paddingLeft: spacing[16],
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
  },
});
