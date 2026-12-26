import React from "react";
import { StyleSheet } from "react-native";
import { spacing } from "@/src/shared/theme/spacing";
import ScreenScaffold from "../ScreenScaffold";

export const financeFormBottomPadding = spacing[24];

type Props = Omit<React.ComponentProps<typeof ScreenScaffold>, "horizontalPadding" | "footerStyle">;

export function FinanceFormScaffold({ contentContainerStyle, ...props }: Props) {
  return (
    <ScreenScaffold
      {...props}
      horizontalPadding={spacing[16]}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      footerStyle={styles.footer}
     
    />
  );
}

const sharedWidth = { width: "100%", maxWidth: 620, alignSelf: "center" } as const;
const styles = StyleSheet.create({
  content: { ...sharedWidth, gap: spacing[16], paddingBottom: financeFormBottomPadding },
  footer: { ...sharedWidth, paddingTop: spacing[12], paddingBottom: financeFormBottomPadding },
});
