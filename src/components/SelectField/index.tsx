import React, { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Feather, MaterialIcons } from "@expo/vector-icons";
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
  compact?: boolean;
  wrapValue?: boolean;
  /** Compact field drawn as a filter chip. */
  chip?: boolean;
  /** Text shown instead of the selected option's label (for example «Repetición: todas»). */
  displayValue?: string;
  footerAction?: { label: string; onPress: () => void };
  /** Icon of the selected option. */
  icon?: React.ComponentProps<typeof MaterialIcons>["name"];
  /** Replaces the list inside the sheet. */
  renderSheet?: (close: () => void) => React.ReactNode;
  /** Recent value offered next to the label; it is applied only when tapped. */
  suggestion?: { label: string; onPress: () => void };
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
  placeholder = "Elige una opción",
  helperText,
  errorText,
  error,
  disabled = false,
  readOnly = false,
  loading = false,
  searchPlaceholder = "Buscar…",
  testID,
  compact: compactProp = false,
  wrapValue = false,
  chip = false,
  displayValue,
  footerAction,
  icon,
  renderSheet,
  suggestion,
}: SelectFieldProps) => {
  const compact = compactProp || chip;
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");
  const isInert = disabled || readOnly || loading;
  const hasError = error || Boolean(errorText);
  const tone = resolveFieldTone({ error: hasError, focused: visible, disabled });
  const helperMessage = hasError ? errorText : helperText;

  const selectedOption = options.find((option) => option.value === value) ?? null;
  const shownValue = displayValue ?? selectedOption?.label ?? placeholder;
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
      {!compact ? <View style={styles.labelRow}>
        <Typography.LabelMedium styles={{ color: tone.label }}>{label}</Typography.LabelMedium>
        {suggestion && !isInert ? (
          <Pressable
            onPress={suggestion.onPress}
            accessibilityRole="button"
            accessibilityLabel={`Usar reciente: ${suggestion.label}`}
            hitSlop={{ top: 16, bottom: 8, left: 12, right: 12 }}
            style={({ pressed }) => [styles.suggestion, pressed && styles.pressedOpacity]}
          >
            <MaterialIcons name="history" size={16} color={color.textSecondary} importantForAccessibility="no" />
            <Typography.Caption numberOfLines={1} styles={styles.suggestionText}>Reciente: {suggestion.label}</Typography.Caption>
          </Pressable>
        ) : null}
      </View> : null}
      <Pressable
        testID={testID}
        onPress={() => {
          if (isInert) return;
          setVisible(true);
        }}
        disabled={isInert}
        accessibilityRole="button"
        accessibilityLabel={compact ? `${label}: ${selectedOption?.label ?? placeholder}` : label}
        accessibilityValue={compact ? undefined : { text: shownValue }}
        accessibilityHint={helperMessage}
        accessibilityState={{ disabled, expanded: visible }}
        hitSlop={chip ? { top: 2, bottom: 2 } : undefined}
        style={({ pressed }) => [
          styles.box,
          { borderColor: tone.border },
          compact && styles.compact,
          chip && styles.chip,
          disabled && styles.disabledBox,
          pressed && !isInert && styles.pressedOpacity,
        ]}
      >
        {icon ? <MaterialIcons name={icon} size={20} color={tone.icon} style={styles.icon} importantForAccessibility="no" /> : null}
        <Typography.BodyLarge
          numberOfLines={wrapValue ? undefined : 1}
          styles={[compact ? styles.compactText : { flex: 1 }, { color: selectedOption ? tone.text : color.textMuted }]}
        >
          {shownValue}
        </Typography.BodyLarge>
        {loading ? (
          <ActivityIndicator size="small" color={tone.icon} />
        ) : compact ? (
          <Feather name="chevron-down" size={16} color={tone.icon} importantForAccessibility="no" />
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

      <BottomSheet visible={visible} onClose={close} title={label} keyboardAware={searchable || !!renderSheet} testID={testID ? `${testID}-sheet` : undefined}>
        {renderSheet ? visible ? renderSheet(close) : null : <>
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
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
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
                  styles={{ flex: 1, color: color.textPrimary }}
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
                {`No encontramos «${query}».`}
              </Typography.BodyMedium>
            ) : null
          }
          ListFooterComponent={!isInert && footerAction ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={footerAction.label}
              onPress={() => {
                Keyboard.dismiss();
                close();
                footerAction.onPress();
              }}
              style={({ pressed }) => [styles.option, styles.footerAction, pressed && styles.pressedOpacity]}
            >
              <MaterialIcons name="add" size={20} color={color.textPrimary} importantForAccessibility="no" />
              <Typography.LabelLarge styles={styles.actionLabel}>{footerAction.label}</Typography.LabelLarge>
            </Pressable>
          ) : undefined}
        />
        </>}
      </BottomSheet>
    </View>
  );
};

export default SelectField;

const styles = StyleSheet.create({
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing[12], marginBottom: spacing[8] },
  suggestion: { flexDirection: "row", alignItems: "center", gap: spacing[4], flexShrink: 1 },
  suggestionText: { color: color.textPrimary, flexShrink: 1 },
  box: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.control,
    minHeight: 48,
    paddingHorizontal: spacing[16],
  },
  compact: { borderWidth: 0, paddingHorizontal: spacing[8], gap: spacing[8], minHeight: 48, alignSelf: "flex-start" },
  chip: { borderWidth: 1, borderRadius: radius.full, paddingHorizontal: spacing[16], minHeight: 44, borderColor: color.borderSubtle, backgroundColor: color.surfaceElevated },
  compactText: { flexShrink: 1, fontSize: 14 },
  icon: { marginRight: spacing[12] },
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
    borderColor: color.borderControl,
  },
  searchInput: {
    flex: 1,
    // Taller than its row: 48 dp to tap, 44 dp drawn.
    minHeight: 48,
    color: color.textPrimary,
    fontFamily: "Figtree_Regular",
    fontSize: 16,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: spacing[20],
    gap: spacing[8],
  },
  footerAction: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border, paddingVertical: spacing[8] },
  actionLabel: { color: color.textPrimary, flex: 1 },
});
