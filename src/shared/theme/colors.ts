import colors from "@/src/constants/colors";

// Los 13 tokens semánticos del anexo §5.1. Ningún componente debe importar
// `@/src/constants/colors` (la escala cruda) directamente — solo estos tokens.
export const color = {
  canvas: colors.backgrounds.base,
  surface: colors.backgrounds.medium,
  surfaceElevated: colors.backgrounds.light,
  brand: colors.primary.main,
  brandStrong: colors.backgrounds.primary,
  textPrimary: colors.textsAndIcons.main,
  textSecondary: colors.textsAndIcons.inputsLabel,
  textMuted: colors.textsAndIcons.dark,
  border: colors.borders.main,
  positive: colors.success,
  negative: colors.error.main,
  warning: colors.complements.yellow,
  onBrand: colors.textsAndIcons.onColor,
} as const;

export type ColorToken = keyof typeof color;

function hexToLinearChannel(hex: string): number {
  const c = parseInt(hex, 16) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const r = hexToLinearChannel(value.slice(0, 2));
  const g = hexToLinearChannel(value.slice(2, 4));
  const b = hexToLinearChannel(value.slice(4, 6));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Contraste WCAG 2.x entre dos colores (relación de luminancia relativa).
// Usado para validar en `colors.test.ts` los pares de tokens con su tamaño
// y peso finales, no solo en teoría (anexo §5.1, cierre de U-04.1).
export function getContrastRatio(hexA: string, hexB: string): number {
  const luminanceA = relativeLuminance(hexA);
  const luminanceB = relativeLuminance(hexB);
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + 0.05) / (darker + 0.05);
}
