import { darkTheme } from "@/src/shared/theme/semantic";

export const launchBrand = {
  // The same as the native splash in app.config.ts.
  background: darkTheme.colors.surfaceBase,
  mark: require("../../../assets/images/splash-mark.png"),
  markSize: 144,
  text: darkTheme.colors.textPrimary,
} as const;
