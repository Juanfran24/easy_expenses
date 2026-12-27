import { color } from "@/src/shared/theme/colors";
import { StyleSheet } from "react-native";

// API legado (H1..P4), con los mismos seis tamaños que la API semántica.
export const styles = StyleSheet.create({
  h1: {
    fontFamily: "Figtree_Bold",
    fontSize: 28,
    color: color.textPrimary,
  },
  h2: {
    fontFamily: "Figtree_SemiBold",
    fontSize: 28,
    color: color.textPrimary,
  },
  h3: {
    fontFamily: "Figtree_Bold",
    fontSize: 20,
    color: color.textPrimary,
  },
  h4: {
    fontFamily: "Figtree_SemiBold",
    fontSize: 20,
    color: color.textPrimary,
  },
  h5Bold: {
    fontFamily: "Figtree_Bold",
    fontSize: 20,
    color: color.textPrimary,
  },
  h5SemiBold: {
    fontFamily: "Figtree_SemiBold",
    fontSize: 20,
    color: color.textPrimary,
  },
  h5Regular: {
    fontFamily: "Figtree_Regular",
    fontSize: 16,
    color: color.textPrimary,
  },
  h6SemiBold: {
    fontFamily: "Figtree_SemiBold",
    fontSize: 16,
    color: color.textPrimary,
  },
  h6Regular: {
    fontFamily: "Figtree_Regular",
    fontSize: 16,
    color: color.textPrimary,
  },
  h6Light: {
    fontFamily: "Figtree_Regular",
    fontSize: 16,
    color: color.textPrimary,
  },
  p1SemiBold: {
    fontFamily: "Figtree_SemiBold",
    fontSize: 16,
    color: color.textPrimary,
  },
  p1Regular: {
    fontFamily: "Figtree_Regular",
    fontSize: 16,
    color: color.textPrimary,
  },
  p2SemiBold: {
    fontFamily: "Figtree_SemiBold",
    fontSize: 14,
    color: color.textPrimary,
  },
  p2Regular: {
    fontFamily: "Figtree_Regular",
    fontSize: 14,
    color: color.textPrimary,
  },
  p3SemiBold: {
    fontFamily: "Figtree_SemiBold",
    fontSize: 14,
    color: color.textPrimary,
  },
  p3Regular: {
    fontFamily: "Figtree_Regular",
    fontSize: 14,
    color: color.textPrimary,
  },
  p3UnderlineRegular: {
    fontFamily: "Figtree_Regular",
    fontSize: 14,
    color: color.textPrimary,
    textDecorationLine: "underline",
  },
  p3Light: {
    fontFamily: "Figtree_Regular",
    fontSize: 14,
    color: color.textPrimary,
  },
  p4Regular: {
    fontFamily: "Figtree_Regular",
    fontSize: 14,
    color: color.textPrimary,
  },
});
