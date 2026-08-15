import { color } from "@/src/shared/theme/colors";
import { StyleSheet } from "react-native";

// API legado (H1..P4): mismos valores visuales que antes de U-04.1, ahora
// leídos desde los tokens de `shared/theme/colors` en vez de la escala cruda
// de `constants/colors` — sin diferencia de hex, es el mismo color. Deuda
// documentada: los tamaños/pesos que no caen en la escala de nueve estilos
// del anexo §5.2 (h2, h5Bold, h5Regular, h6SemiBold, h6Light, p1SemiBold,
// p2Regular, p3Regular, p3UnderlineRegular, p3Light, p4Regular) se mantienen
// tal cual — migrarlos exige elegir a qué estilo semántico corresponde cada
// pantalla, decisión de U-04.1 explícitamente diferida a cada sesión que
// toque esa pantalla (ver docs/SESIONES_UI_EASY_EXPENSES_DEV.md, U-04.1).
export const styles = StyleSheet.create({
  h1: {
    fontFamily: "Sora_ExtraBold",
    fontSize: 32,
    fontWeight: "600",
    color: color.textPrimary,
  },
  h2: {
    fontFamily: "Sora_SemiBold",
    fontSize: 28,
    fontWeight: "600",
    color: color.textPrimary,
  },
  h3: {
    fontFamily: "Sora_Bold",
    fontSize: 24,
    fontWeight: "600",
    color: color.textPrimary,
  },
  h4: {
    fontFamily: "Sora_SemiBold",
    fontSize: 20,
    fontWeight: "600",
    color: color.textPrimary,
  },
  h5Bold: {
    fontFamily: "Sora_Bold",
    fontSize: 18,
    fontWeight: "600",
    color: color.textPrimary,
  },
  h5SemiBold: {
    fontFamily: "Sora_SemiBold",
    fontSize: 18,
    fontWeight: "600",
    color: color.textPrimary,
  },
  h5Regular: {
    fontFamily: "Sora_Regular",
    fontSize: 18,
    fontWeight: "400",
    color: color.textPrimary,
  },
  h6SemiBold: {
    fontFamily: "Sora_SemiBold",
    fontSize: 16,
    fontWeight: "600",
    color: color.textPrimary,
  },
  h6Regular: {
    fontFamily: "Sora_Regular",
    fontSize: 16,
    fontWeight: "400",
    color: color.textPrimary,
  },
  h6Light: {
    fontFamily: "Sora_Light",
    fontSize: 16,
    fontWeight: "300",
    color: color.textPrimary,
  },
  p1SemiBold: {
    fontFamily: "Sora_SemiBold",
    fontSize: 15,
    fontWeight: "600",
    color: color.textPrimary,
  },
  p1Regular: {
    fontFamily: "Sora_Regular",
    fontSize: 15,
    fontWeight: "400",
    color: color.textPrimary,
  },
  p2SemiBold: {
    fontFamily: "Sora_SemiBold",
    fontSize: 14,
    fontWeight: "600",
    color: color.textPrimary,
  },
  p2Regular: {
    fontFamily: "Sora_Regular",
    fontSize: 14,
    fontWeight: "400",
    color: color.textPrimary,
  },
  p3SemiBold: {
    fontFamily: "Sora_SemiBold",
    fontSize: 13,
    fontWeight: "600",
    color: color.textPrimary,
  },
  p3Regular: {
    fontFamily: "Sora_Regular",
    fontSize: 13,
    fontWeight: "400",
    color: color.textPrimary,
  },
  p3UnderlineRegular: {
    fontFamily: "Sora_Regular",
    fontSize: 13,
    fontWeight: "400",
    color: color.brand,
    textDecorationLine: "underline",
  },
  p3Light: {
    fontFamily: "Sora_Light",
    fontSize: 13,
    fontWeight: "300",
    color: color.textPrimary,
  },
  p4Regular: {
    fontFamily: "Sora_Regular",
    fontSize: 10,
    fontWeight: "400",
    color: color.textPrimary,
  },
});
