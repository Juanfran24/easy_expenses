import React, { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { BottomSheet } from "../BottomSheet";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { resolveFieldTone } from "@/src/shared/theme/fieldTone";

export interface SelectFieldOption {
  label: string;
  value: string;
}

export interface SelectFieldProps {
  label: string;
  value: string | null;
  options: SelectFieldOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  errorText?: string;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  searchPlaceholder?: string;
  testID?: string;
}

// Anexo §6.1: "Selección única mediante bottom sheet; búsqueda cuando haya
// listas largas". §6.4 fija el umbral concreto en doce opciones.
const SEARCH_THRESHOLD = 12;

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(new RegExp("[\\u0300-\\u036f]", "g"), "")
    .toLowerCase();

// Reemplaza el modal blanco sin búsqueda de AppSelect y el posicionamiento
// manual por coordenadas de AppComboBox (anexo §6.4) por un único patrón:
// bottom sheet temático, anclado por layout, con búsqueda cuando aplica.
export const SelectField = ({
  label,
  value,
  options,
  onChange,
  placeholder = "Selecciona una opción",
  helperText,
  errorText,
  error,
  disabled = false,
  readOnly = false,
  loading = false,
  searchPlaceholder = "Buscar...",
  testID,
}: SelectFieldProps) => {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");
  const isInert = disabled || readOnly || loading;
  const hasError = error || Boolean(errorText);
  const tone = resolveFieldTone({ error: hasError, focused: visible, disabled });
  const helperMessage = hasError ? errorText : helperText;

  const selectedOption = options.find((option) => option.value === value) ?? null;
  const searchable = options.length > SEARCH_THRESHOLD;
  const filteredOptions = useMemo(() => {
    if (!searchable || query.trim() === "") return options;
    const needle = normalize(query);
    return options.filter((option) => normalize(option.label).includes(needle));
  }, [options, query, searchable]);

  const close = () => {
    setVisible(false);
    setQuery("");
  };

  const handleSelect = (option: SelectFieldOption) => {
    onChange(option.value);
    close();
  };

  return (
    <View>
      <Typography.LabelMedium styles={{ color: tone.label, marginBottom: spacing[8] }}>
        {label}
      </Typography.LabelMedium>
      <Pressable
        testID={testID}
        onPress={() => {
          if (isInert) return;
          setVisible(true);
        }}
        disabled={isInert}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={helperMessage}
        accessibilityState={{ disabled, expanded: visible }}
        style={({ pressed }) => [
          styles.box,
          { borderColor: tone.border },
          disabled && styles.disabledBox,
          pressed && !isInert && styles.pressedOpacity,
        ]}
      >
        <Typography.BodyLarge
          numberOfLines={1}
          styles={{ flex: 1, color: selectedOption ? tone.text : color.textMuted }}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Typography.BodyLarge>
        {loading ? (
          <ActivityIndicator size="small" color={tone.icon} />
        ) : (
          <MaterialIcons
            name="arrow-drop-down"
            size={24}
            color={tone.icon}
            importantForAccessibility="no"
          />
        )}
      </Pressable>
      {helperMessage ? (
        <Typography.Caption
          accessibilityLiveRegion={hasError ? "polite" : "none"}
          styles={{ color: tone.helper, marginTop: spacing[4] }}
        >
          {helperMessage}
        </Typography.Caption>
      ) : null}

      <BottomSheet visible={visible} onClose={close} title={label} testID={testID ? `${testID}-sheet` : undefined}>
        {searchable ? (
          <View style={styles.searchRow}>
            <MaterialIcons name="search" size={20} color={color.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor={color.textMuted}
              style={styles.searchInput}
              accessibilityLabel={searchPlaceholder}
            />
          </View>
        ) : null}
        <FlatList
          data={filteredOptions}
          keyExtractor={(item) => item.value}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const isSelected = item.value === value;
            return (
              <Pressable
                onPress={() => handleSelect(item)}
                accessibilityRole="menuitem"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [styles.option, pressed && styles.pressedOpacity]}
              >
                <Typography.BodyLarge
                  styles={{ flex: 1, color: isSelected ? color.brand : color.textPrimary }}
                >
                  {item.label}
                </Typography.BodyLarge>
                {isSelected ? (
                  <MaterialIcons name="check" size={20} color={color.brand} importantForAccessibility="no" />
                ) : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            searchable && query.trim() !== "" ? (
              <Typography.BodyMedium styles={{ color: color.textMuted, padding: spacing[20] }}>
                {`No se encontraron resultados para "${query}".`}
              </Typography.BodyMedium>
            ) : null
          }
        />
      </BottomSheet>
    </View>
  );
};

export default SelectField;

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.control,
    minHeight: 48,
    paddingHorizontal: spacing[16],
  },
  disabledBox: {
    opacity: 0.5,
  },
  pressedOpacity: {
    opacity: 0.7,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[8],
    marginHorizontal: spacing[20],
    marginTop: spacing[16],
    marginBottom: spacing[8],
    paddingHorizontal: spacing[16],
    height: 44,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: color.border,
  },
  searchInput: {
    flex: 1,
    color: color.textPrimary,
    fontFamily: "Sora_Regular",
    fontSize: 15,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: spacing[20],
    gap: spacing[8],
  },
});
