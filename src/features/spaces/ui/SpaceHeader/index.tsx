import React from "react";
import { StyleSheet, View } from "react-native";
import AppBarMenu from "@/src/components/AppBarMenu";
import { SpaceSwitcher } from "../SpaceSwitcher";

/** Shared context header for tab screens with no native stack header. */
export function SpaceHeader() {
  return (
    <View style={styles.header}>
      <View style={styles.space}><SpaceSwitcher variant="immersive" /></View>
      <AppBarMenu />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  space: { flex: 1, minWidth: 0 },
});
