/**
 * Primitive Tokens: Raw design values (colors, spacing, typography, radii, shadows).
 * Designed for a modern, sleek Fintech aesthetic suitable for developer portfolio showcase.
 */

export const midnightEmerald = {
  canvas: "#071D16",
  surface: "#0E3B2E",
  elevated: "#174D38",
  border: "#2E7D5B",
  accent: "#5EBE97",
  text: "#D6F7E8",
} as const;

export const palette = {
  // Neutral Slate scale (Cool, modern dark/light tones)
  slate950: "#090D16",
  slate900: "#0F172A",
  slate850: "#172033",
  slate800: "#1E293B",
  slate700: "#334155",
  slate600: "#475569",
  slate500: "#64748B",
  slate400: "#94A3B8",
  slate300: "#CBD5E1",
  slate200: "#E2E8F0",
  slate100: "#F1F5F9",
  slate50: "#F8FAFC",
  white: "#FFFFFF",
  black: "#000000",
  mint300: "#BAF4D9",
  mint400: "#8DE3BF",
  forest950: "#102420",

  // Brand Accent (Modern Electric Cyan / Indigo blend)
  cyan500: "#06B6D4",
  cyan50: "#ECFEFF",
  cyan400: "#22D3EE",
  cyan600: "#0891B2",
  cyan950: "#083344",

  indigo500: "#6366F1",
  indigo600: "#4F46E5",
  indigo400: "#818CF8",

  // Financial Semantics
  // Income / Positive (Vibrant Emerald)
  emerald500: "#10B981",
  emerald400: "#34D399",
  emerald600: "#059669",
  emerald950: "#064E3B",

  // Expense / Negative (Vibrant Rose Red)
  rose500: "#F43F5E",
  rose400: "#FB7185",
  rose600: "#E11D48",
  rose950: "#4C0519",

  // Warning / Pending (Warm Amber)
  amber500: "#F59E0B",
  amber400: "#FBBF24",
  amber600: "#D97706",
  amber950: "#451A03",

  // Informational / Transfer (Cool Blue)
  blue500: "#3B82F6",
  blue400: "#60A5FA",
  blue600: "#2563EB",
  blue950: "#172554",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const fontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  h3: 24,
  h2: 28,
  h1: 34,
  display: 40,
} as const;

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;
