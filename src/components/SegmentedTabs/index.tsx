import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { color } from "@/src/shared/theme/colors";
import { immersiveChrome } from "@/src/shared/theme/semantic";
import Typography from "../Typography";

export function SegmentedTabs<Value extends string>({ label, options, value, onChange, disabled }: {
  label: string;
  options: readonly { value: Value; label: string; testID?: string }[];
  /** Undefined when nothing has been chosen yet. */
  value: Value | undefined;
  onChange: (value: Value) => void;
  disabled?: boolean;
}) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.track}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            disabled={disabled}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, disabled: !!disabled }}
            style={({ pressed }) => [styles.tab, selected && styles.selected, pressed && styles.pressed]}
            onPress={() => { if (!selected) onChange(option.value); }}
            testID={option.testID}
          >
            <Typography.LabelMedium styles={[styles.label, selected && styles.selectedLabel]}>
              {option.label}
            </Typography.LabelMedium>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: "row", flexWrap: "wrap", gap: 4, padding: 4, borderRadius: 24, backgroundColor: immersiveChrome.surface },
  tab: { flexGrow: 1, flexShrink: 1, minHeight: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  selected: { backgroundColor: color.brand },
  pressed: { opacity: 0.65 },
  label: { textAlign: "center", color: color.textSecondary },
  selectedLabel: { color: color.onBrand },
});
