import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";

export const launchBrand = {
  background: darkTheme.colors.surfaceCard,
  gradient: immersiveGradient,
  locations: [0, 0.5, 1],
  mark: require("../../../assets/images/splash-mark.png"),
  markSize: 144,
  text: darkTheme.colors.textPrimary,
  mint: darkTheme.colors.brandPrimary,
} as const;
