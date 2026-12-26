import React from "react";
import { formatDayTime } from "@/src/utils/dateFormat";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { color } from "@/src/shared/theme/colors";

interface OfflineBannerProps {
  lastUpdatedAt?: Date | null;
  message?: string;
}

const DEFAULT_MESSAGE =
  "Sin conexión. Ves lo último que se cargó.";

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
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: color.surfaceElevated,
        borderWidth: 1,
        borderColor: color.borderSubtle,
        borderRadius: 12,
        padding: 12,
        marginHorizontal: 16,
        marginBottom: 12,
      }}
    >
      <MaterialIcons
        name="cloud-off"
        size={20}
        color={color.textMuted}
      />
      <FlexBox style={{ flex: 1 }}>
        <Typography.P4.Regular styles={{ color: color.textMuted }}>
          {message}
        </Typography.P4.Regular>
        {lastUpdatedAt ? (
          <Typography.P4.Regular styles={{ color: color.textMuted }}>
            {`Última actualización: ${formatDayTime(lastUpdatedAt)}`}
          </Typography.P4.Regular>
        ) : null}
      </FlexBox>
    </FlexBox>
  );
};

export default OfflineBanner;
