import React, { useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Feather, MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { BottomSheet } from "@/src/components/BottomSheet";
import { color } from "@/src/shared/theme/colors";
import { darkTheme } from "@/src/shared/theme/semantic";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { SpaceType } from "@/src/models/Space";
import { useActiveSpace } from "../../hooks/useActiveSpace";
import { UserSpace } from "../../hooks/useUserSpaces";

const SPACE_TYPE_LABEL: Record<SpaceType, string> = {
  personal: "Personal",
  household: "Hogar",
  group: "Grupo",
};

export interface SpaceSwitcherProps {
  // Anexo §4.3: "cambiar de espacio debe limpiar filtros dependientes y
  // recargar datos" — limpiar filtros es responsabilidad de la pantalla que
  // los tenga; este callback le avisa que el espacio activo cambió. Sin
  // pantalla consumidora todavía (mismo patrón "construido, no conectado"
  // de U-04.2/U-04.3), queda listo para cuando exista una.
  onSwitch?: (spaceId: string) => void;
  testID?: string;
  variant?: "default" | "home" | "immersive";
}

// Anexo §4.3/§6.1: encabezado con nombre del espacio y chevron que abre un
// bottom sheet con los espacios disponibles y su tipo. "No mezclar
// información de dos espacios durante loading o transición" se cumple por
// construcción: `displayReady` exige tanto que `useActiveSpace()` haya
// terminado de cargar como que `activeSpace` ya resuelva a una entrada real
// — mientras eso no pase, el trigger muestra un placeholder inerte, nunca
// un nombre a medias ni el del espacio anterior.
export const SpaceSwitcher = ({ onSwitch, testID, variant = "default" }: SpaceSwitcherProps) => {
  const [visible, setVisible] = useState(false);
  const { activeSpace, spaces, isLoading, switchSpace } = useActiveSpace();
  const displayReady = !isLoading && activeSpace !== null;
  const isReadOnly = activeSpace?.role === "viewer";

  const handleSelect = (entry: UserSpace) => {
    if (entry.space.id !== activeSpace?.space.id) {
      switchSpace(entry.space.id);
      onSwitch?.(entry.space.id);
    }
    setVisible(false);
  };

  return (
    <>
      <Pressable
        testID={testID}
        onPress={() => {
          if (!displayReady) return;
          setVisible(true);
        }}
        disabled={!displayReady}
        accessibilityRole="button"
        accessibilityLabel={
          displayReady
            ? `Espacio activo: ${activeSpace.space.name}${isReadOnly ? ", solo lectura" : ""}`
            : "Cargando espacio"
        }
        accessibilityHint={displayReady ? "Abre la lista de espacios disponibles" : undefined}
        accessibilityState={{ disabled: !displayReady, expanded: visible }}
        style={({ pressed }) => [styles.trigger, variant !== "default" && styles.homeTrigger, variant === "immersive" && styles.immersive, pressed && displayReady && styles.pressedOpacity]}
      >
        {variant !== "default" ? (
          <>
            <View style={styles.homeIcon} importantForAccessibility="no-hide-descendants">
              <MaterialIcons name={activeSpace?.space.type === "household" ? "home" : activeSpace?.space.type === "group" ? "people" : "person"} size={21} color={darkTheme.colors.brandPrimary} />
            </View>
            <View style={[styles.homeText, variant === "immersive" && styles.immersiveText]}>
              {variant !== "immersive" ? <Typography.Caption styles={styles.homeLabel}>ESPACIO ACTUAL</Typography.Caption> : null}
              <Typography.LabelLarge styles={styles.homeName} numberOfLines={1}>
                {displayReady ? activeSpace.space.name : "Cargando espacio…"}
              </Typography.LabelLarge>
              {displayReady && isReadOnly ? <Typography.Caption styles={styles.homeReadOnly}>Solo lectura</Typography.Caption> : null}
            </View>
          </>
        ) : (
          <Typography.Caption styles={{ color: color.textSecondary }} numberOfLines={1}>
            {displayReady ? activeSpace.space.name : "Cargando espacio…"}
          </Typography.Caption>
        )}
        {variant === "default" && displayReady && isReadOnly ? (
          <View style={styles.readOnlyPill}>
            <Typography.Caption styles={{ color: color.textMuted }}>Solo lectura</Typography.Caption>
          </View>
        ) : null}
        {displayReady && variant === "immersive" ? (
          <Feather name="chevron-down" size={16} color={darkTheme.colors.brandPrimary} importantForAccessibility="no" />
        ) : displayReady ? (
          <MaterialIcons
            name="expand-more"
            size={variant === "home" ? 22 : 16}
            color={variant !== "default" ? darkTheme.colors.brandPrimary : color.textMuted}
            importantForAccessibility="no"
          />
        ) : null}
      </Pressable>

      <BottomSheet visible={visible} onClose={() => setVisible(false)} title="Cambiar de espacio" testID={testID ? `${testID}-sheet` : undefined}>
        <FlatList
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          data={spaces}
          keyExtractor={(entry) => entry.space.id}
          renderItem={({ item }) => {
            const isSelected = item.space.id === activeSpace?.space.id;
            return (
              <Pressable
                onPress={() => handleSelect(item)}
                accessibilityRole="menuitem"
                accessibilityLabel={`${item.space.name}, ${SPACE_TYPE_LABEL[item.space.type]}${
                  item.role === "viewer" ? ", solo lectura" : ""
                }`}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [styles.option, isSelected && styles.selectedOption, pressed && styles.pressedOpacity]}
              >
                <View style={styles.homeIcon} importantForAccessibility="no-hide-descendants">
                  <MaterialIcons
                    name={item.space.type === "household" ? "home" : item.space.type === "group" ? "people" : "person"}
                    size={21}
                    color={darkTheme.colors.brandText}
                  />
                </View>
                <View style={styles.optionText}>
                  <Typography.BodyLarge
                    styles={{ color: isSelected ? darkTheme.colors.brandText : darkTheme.colors.textPrimary }}
                  >
                    {item.space.name}
                  </Typography.BodyLarge>
                  <Typography.Caption styles={{ color: darkTheme.colors.textMuted }}>
                    {`${SPACE_TYPE_LABEL[item.space.type]}${
                      item.role === "viewer" ? " · Solo lectura" : ""
                    }`}
                  </Typography.Caption>
                </View>
                {isSelected ? (
                  <MaterialIcons name="check" size={20} color={darkTheme.colors.brandText} importantForAccessibility="no" />
                ) : null}
              </Pressable>
            );
          }}
        />
      </BottomSheet>
    </>
  );
};

export default SpaceSwitcher;

const styles = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[4],
    minHeight: 48,
    alignSelf: "flex-start",
  },
  pressedOpacity: {
    opacity: 0.7,
  },
  homeTrigger: {
    alignSelf: "stretch",
    minHeight: 56,
    gap: spacing[12],
    paddingHorizontal: spacing[12],
    paddingVertical: spacing[8],
    backgroundColor: darkTheme.colors.surfaceBase,
    borderColor: darkTheme.colors.borderDefault,
    borderWidth: 1,
    borderRadius: 18,
  },
  immersive: { backgroundColor: "transparent", borderWidth: 0, paddingHorizontal: 0, alignSelf: "flex-start", maxWidth: "100%", gap: 8 },
  immersiveText: { flex: 0, flexShrink: 1 },
  homeIcon: {
    width: 36,
    height: 36,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: darkTheme.colors.surfaceElevated,
  },
  homeText: { flex: 1, minWidth: 0, gap: 2 },
  homeLabel: { color: color.brand, letterSpacing: 1.1, fontSize: 10 },
  homeName: { color: color.textPrimary },
  homeReadOnly: { color: color.textSecondary },
  readOnlyPill: {
    paddingHorizontal: spacing[8],
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: color.surface,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    marginHorizontal: spacing[16],
    marginBottom: spacing[8],
    paddingHorizontal: spacing[12],
    paddingVertical: spacing[8],
    gap: spacing[12],
    borderRadius: radius.lg,
  },
  selectedOption: { backgroundColor: darkTheme.colors.brandSubtle },
  optionText: {
    flex: 1,
    gap: 2,
  },
});
