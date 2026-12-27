import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { color as themeColor } from "@/src/shared/theme/colors";

interface ProgressBarProps {
  /** 1 is the whole bar; anything above fills it. */
  ratio: number;
  color: string;
  /** Marks the limit inside the bar once it has been exceeded. */
  markLimit?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The figures always go in text next to it, so screen readers skip the bar. */
export const ProgressBar = ({ ratio, color, markLimit = false, style }: ProgressBarProps) => (
  <View style={[styles.track, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
    {ratio > 0 ? (
      <View style={[styles.fill, { width: `${Math.min(ratio, 1) * 100}%`, backgroundColor: color }]} />
    ) : null}
    {markLimit && ratio > 1 ? <View style={[styles.limit, { left: `${100 / ratio}%` }]} /> : null}
  </View>
);

export default ProgressBar;

const HEIGHT = 10;

const styles = StyleSheet.create({
  track: { height: HEIGHT, borderRadius: HEIGHT / 2, backgroundColor: themeColor.canvas, overflow: "hidden" },
  // Un avance pequeño sigue viéndose como barra, no como un corte.
  fill: { height: HEIGHT, minWidth: HEIGHT, borderRadius: HEIGHT / 2 },
  limit: { position: "absolute", top: 0, bottom: 0, width: 3, marginLeft: -1.5, backgroundColor: themeColor.canvas },
});
