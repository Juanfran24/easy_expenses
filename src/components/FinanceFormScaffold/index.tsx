import React from "react";
import { StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { immersiveGradient } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import ScreenScaffold from "../ScreenScaffold";

export const financeFormBottomPadding = spacing[24];

type Props = Omit<React.ComponentProps<typeof ScreenScaffold>, "background" | "horizontalPadding" | "footerStyle">;

export function FinanceFormScaffold({ contentContainerStyle, ...props }: Props) {
  return (
    <ScreenScaffold
      {...props}
      horizontalPadding={spacing[16]}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      footerStyle={styles.footer}
      background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}
    />
  );
}

const sharedWidth = { width: "100%", maxWidth: 620, alignSelf: "center" } as const;
const styles = StyleSheet.create({
  content: { ...sharedWidth, gap: spacing[16], paddingBottom: financeFormBottomPadding },
  footer: { ...sharedWidth, backgroundColor: "transparent", paddingTop: spacing[12], paddingBottom: financeFormBottomPadding },
});
