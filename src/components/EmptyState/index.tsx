import React from "react";
import { View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { AppButton } from "../AppButton";
import { FlexBox } from "../FlexBox";
import colors from "@/src/constants/colors";

interface EmptyStateProps {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

// anexo UI/UX §6.1 y §7.1: "Explicar qué falta y ofrecer la primera acción
// útil." Deliberadamente separado de ErrorState (mismo anexo §6.4: NoData
// no distinguía vacío de error): esto es "no hay nada todavía", no "no se
// pudo obtener lo que sí existe".
export const EmptyState = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) => {
  return (
    <FlexBox
      style={{
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 32,
        paddingHorizontal: 24,
      }}
    >
      <MaterialIcons name={icon} size={50} color={colors.textsAndIcons.dark} />
      <Typography.P2.SemiBold styles={{ textAlign: "center" }}>
        {title}
      </Typography.P2.SemiBold>
      {description ? (
        <Typography.P4.Regular
          styles={{ textAlign: "center", color: colors.textsAndIcons.dark }}
        >
          {description}
        </Typography.P4.Regular>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: 8 }}>
          <AppButton variant="outlined" title={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </FlexBox>
  );
};

export default EmptyState;
