import React, { useState, useRef, useEffect } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  LayoutAnimation,
  UIManager,
  Platform,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { color } from "@/src/shared/theme/colors";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Option = {
  label: string;
  value: string;
};

type Props = {
  label?: string;
  options: Option[];
  onSelectionChange?: (selectedValues: string[]) => void;
  selectedValues?: string[];
  error?: boolean;
  helperText?: string;
  onBlur?: () => void;
};

// Half of the 8 dp between chips. The chip needs it too: on Android its button
// gets no touch that falls outside the chip.
const CHIP_HIT_SLOP = { top: 4, bottom: 4, right: 4 };
// 48 dp wide; the height stops at 36 so that it never removes the chip in the next row.
const REMOVE_HIT_SLOP = { top: 11, bottom: 11, left: 21, right: 13 };

// Only reminders use this field.
const EMPTY = "Sin recordatorios";

const MultiSelectWithChips: React.FC<Props> = ({
  label = "Seleccionar",
  options,
  onSelectionChange,
  selectedValues: externalSelectedValues,
  error,
  helperText,
  onBlur,
}) => {
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [selectedValues, setSelectedValues] = useState<string[]>(
    externalSelectedValues || []
  );
  const dropdownAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (externalSelectedValues !== undefined) {
      setSelectedValues(externalSelectedValues);
    }
  }, [externalSelectedValues]);

  useEffect(() => {
    if (dropdownVisible) {
      Animated.timing(dropdownAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(dropdownAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [dropdownVisible, dropdownAnim]);

  const toggleDropdown = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setDropdownVisible(!dropdownVisible);
  };

  const toggleSelect = (value: string) => {
    const newValues = selectedValues.includes(value)
      ? selectedValues.filter((v) => v !== value)
      : [...selectedValues, value];

    setSelectedValues(newValues);
    if (onSelectionChange) {
      onSelectionChange(newValues);
    }
  };

  const removeChip = (value: string) => {
    const newValues = selectedValues.filter((v) => v !== value);
    setSelectedValues(newValues);
    if (onSelectionChange) {
      onSelectionChange(newValues);
    }
  };

  const labelOf = (value: string) => options.find((o) => o.value === value)?.label ?? value;

  const renderDropdown = () => {
    const translateY = dropdownAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [-10, 0],
    });

    return (
      dropdownVisible && (
        <Animated.View
          style={[
            styles.dropdown,
            {
              opacity: dropdownAnim,
              transform: [{ translateY }],
            },
          ]}
        >
          {options.map((option) => {
            const isSelected = selectedValues.includes(option.value);
            return (
              <TouchableOpacity
                key={option.value}
                style={styles.option}
                onPress={() => toggleSelect(option.value)}
                accessibilityRole="checkbox"
                accessibilityLabel={option.label}
                accessibilityState={{ checked: isSelected }}
              >
                <MaterialIcons
                  name={isSelected ? "check-box" : "check-box-outline-blank"}
                  size={20}
                  color={
                    isSelected ? color.brand : color.textMuted
                  }
                  style={{ marginRight: 8 }}
                />
                <Typography.H6.Regular>{option.label}</Typography.H6.Regular>
              </TouchableOpacity>
            );
          })}
        </Animated.View>
      )
    );
  };

  return (
    <View>
      <Typography.LabelMedium styles={error && { color: color.negative }}>
        {label}
      </Typography.LabelMedium>

      <TouchableOpacity
        style={{
          ...styles.selectBox,
          borderColor: error ? color.negative : color.borderControl,
        }}
        onPress={toggleDropdown}
        onBlur={onBlur}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selectedValues.map(labelOf).join(", ") || EMPTY }}
        accessibilityState={{ expanded: dropdownVisible }}
      >
        <View style={styles.chipsContainer}>
          {!(selectedValues.length === 0) ? (
            selectedValues.map((value) => {
              const label = labelOf(value);
              return (
                <View key={value} style={styles.chip} hitSlop={CHIP_HIT_SLOP}>
                  <Text style={styles.chipText}>{label}</Text>
                  <TouchableOpacity
                    onPress={() => removeChip(value)}
                    hitSlop={REMOVE_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${label}`}
                  >
                    <MaterialIcons
                      name="cancel"
                      size={14}
                      color={color.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              );
            })
          ) : (
            <Typography.P1.Regular
              styles={{
                color: error ? color.negative : color.textMuted,
              }}
            >
              {EMPTY}
            </Typography.P1.Regular>
          )}
        </View>
        <MaterialIcons
          name={dropdownVisible ? "arrow-drop-up" : "arrow-drop-down"}
          size={24}
          color={error ? color.negative : color.textMuted}
        />
      </TouchableOpacity>
      {helperText && (
        <Typography.P3.Regular
          styles={{
            color: error ? color.negative : color.textMuted,
            marginTop: 4,
          }}
        >
          {helperText}
        </Typography.P3.Regular>
      )}

      {renderDropdown()}
    </View>
  );
};

export default MultiSelectWithChips;

const styles = StyleSheet.create({
  selectBox: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    flex: 1,
    gap: 4,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 4,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: color.border,
  },
  chipText: {
    color: color.textPrimary,
    marginRight: 4,
  },
  dropdown: {
    marginTop: 4,
    backgroundColor: color.surface,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
  },
});
