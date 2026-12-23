import { TextStyle } from "react-native";

// Each family name already carries its weight. Never add `fontWeight` next to it:
// expo-font registers these files as NORMAL only, so from 700 up Android looks for a
// BOLD variant, does not find it and silently draws Roboto instead.
export const fonts = {
  regular: "Figtree_Regular",
  semibold: "Figtree_SemiBold",
  bold: "Figtree_Bold",
} as const;

// The only six sizes in the app. 12 is for the tab bar and chart axes.
export const fontScale = [12, 14, 16, 20, 28, 40] as const;

export const typography = {
  figure: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 48, letterSpacing: -0.8 },
  display: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36, letterSpacing: -0.3 },
  titleLarge: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36, letterSpacing: -0.3 },
  titleMedium: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 28 },
  titleSmall: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  bodyLarge: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  labelLarge: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  labelMedium: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  micro: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TextStyle>;

export type TypographyToken = keyof typeof typography;
