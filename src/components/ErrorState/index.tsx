import React from "react";
import { View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { AppButton } from "../AppButton";
import { FlexBox } from "../FlexBox";
import { color } from "@/src/shared/theme/colors";

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
}

// anexo UI/UX §7.1: "Error recuperable: mensaje cercano, motivo entendible
// y botón 'Reintentar'." Separado de EmptyState (§6.4: NoData no
// distinguía vacío de error) para que un fallo de red deje de verse igual
// que "todavía no hay nada aquí".
export const ErrorState = ({
  message,
  onRetry,
  retryLabel = "Reintentar",
}: ErrorStateProps) => {
  return (
    <FlexBox
      accessibilityLiveRegion="polite"
      style={{
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 32,
        paddingHorizontal: 24,
      }}
    >
      <MaterialIcons name="error-outline" size={50} color={color.negative} />
      <Typography.P2.SemiBold
        styles={{ textAlign: "center", color: color.negative }}
      >
        {message}
      </Typography.P2.SemiBold>
      <View style={{ marginTop: 8 }}>
        <AppButton variant="secondary" title={retryLabel} onPress={onRetry} />
      </View>
    </FlexBox>
  );
};

export default ErrorState;
