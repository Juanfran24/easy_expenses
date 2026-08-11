import React from "react";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import colors from "@/src/constants/colors";

interface OfflineBannerProps {
  lastUpdatedAt?: Date | null;
  message?: string;
}

const DEFAULT_MESSAGE =
  "Sin conexión. Estás viendo la información disponible en este dispositivo.";

// anexo UI/UX §7.1: "Offline con caché: mostrar banner y datos guardados
// con fecha de última actualización si se conoce" y "Offline sin datos:
// estado completo; no prometer una cola de sincronización no
// implementada" — por eso este banner solo informa qué se está viendo,
// nunca sugiere que los cambios se sincronizarán solos (esa capacidad no
// existe todavía).
export const OfflineBanner = ({
  lastUpdatedAt,
  message = DEFAULT_MESSAGE,
}: OfflineBannerProps) => {
  return (
    <FlexBox
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: colors.backgrounds.light,
        borderRadius: 8,
        padding: 12,
        marginHorizontal: 16,
        marginBottom: 12,
      }}
    >
      <MaterialIcons
        name="cloud-off"
        size={20}
        color={colors.textsAndIcons.dark}
      />
      <FlexBox style={{ flex: 1 }}>
        <Typography.P4.Regular styles={{ color: colors.textsAndIcons.dark }}>
          {message}
        </Typography.P4.Regular>
        {lastUpdatedAt ? (
          <Typography.P4.Regular styles={{ color: colors.textsAndIcons.dark }}>
            {`Última actualización: ${lastUpdatedAt.toLocaleString()}`}
          </Typography.P4.Regular>
        ) : null}
      </FlexBox>
    </FlexBox>
  );
};

export default OfflineBanner;
