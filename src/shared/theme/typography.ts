import { TextStyle } from "react-native";

// Los nueve estilos del anexo §5.2, en Sora. `fontWeight` replica el peso
// real del archivo de fuente cargado en `src/app/index.tsx` (Sora_ExtraBold
// = 800, Sora_Bold = 700, Sora_SemiBold = 600, Sora_Regular = 400) — nunca
// un valor distinto al de la familia, que es el bug que el anexo señala en
// `Typography` (§5.2 "no combinar fontFamily con un fontWeight incompatible").
export const typography = {
  display: {
    fontFamily: "Sora_ExtraBold",
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "800",
  },
  titleLarge: {
    fontFamily: "Sora_Bold",
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700",
  },
  titleMedium: {
    fontFamily: "Sora_SemiBold",
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "600",
  },
  titleSmall: {
    fontFamily: "Sora_SemiBold",
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
  },
  bodyLarge: {
    fontFamily: "Sora_Regular",
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400",
  },
  bodyMedium: {
    fontFamily: "Sora_Regular",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "400",
  },
  labelLarge: {
    fontFamily: "Sora_SemiBold",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  labelMedium: {
    fontFamily: "Sora_SemiBold",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
  },
  caption: {
    fontFamily: "Sora_Regular",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
  },
} as const satisfies Record<string, TextStyle>;

export type TypographyToken = keyof typeof typography;
