import { midnightEmerald, palette } from "./tokens";

export const immersiveGradient = [
  midnightEmerald.elevated,
  midnightEmerald.surface,
  midnightEmerald.canvas,
] as const;

export const immersiveChrome = {
  surface: `${midnightEmerald.text}1A`,
  border: `${midnightEmerald.text}29`,
} as const;

export type ThemeMode = "dark" | "light";

export interface SemanticTheme {
  mode: ThemeMode;
  colors: {
    // Background surfaces (Depth hierarchy)
    surfaceBase: string;       // App main background
    surfaceCard: string;       // Cards / modals background
    surfaceElevated: string;   // Dropdowns / toolbars / FABs
    surfaceSubtle: string;     // Inputs / chips / inactive tabs

    // Borders & Dividers
    borderSubtle: string;
    borderDefault: string;
    borderFocus: string;

    // Text & Icons
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    textInverse: string;

    // Brand & Interactive
    brandPrimary: string;
    brandHover: string;
    brandSubtle: string;
    brandText: string;

    // Financial Status
    income: string;
    incomeSubtle: string;
    expense: string;
    /** Same red, one step deeper: tells apart from the green in bars for colour-blind people. Not for text. */
    expenseFill: string;
    expenseSubtle: string;
    warning: string;
    warningSubtle: string;
    transfer: string;
    transferSubtle: string;

    // Overlays & Feedback
    overlay: string;
    success: string;
    danger: string;
    /** Error text: `danger` stays below 4.5:1 on elevated surfaces. */
    dangerText: string;
  };
}

export const darkTheme: SemanticTheme = {
  mode: "dark",
  colors: {
    surfaceBase: midnightEmerald.canvas,
    surfaceCard: midnightEmerald.surface,
    surfaceElevated: midnightEmerald.elevated,
    surfaceSubtle: midnightEmerald.surface,

    borderSubtle: midnightEmerald.elevated,
    borderDefault: midnightEmerald.border,
    borderFocus: midnightEmerald.accent,

    textPrimary: midnightEmerald.text,
    textSecondary: midnightEmerald.text,
    textMuted: `${midnightEmerald.text}CC`,
    textInverse: midnightEmerald.canvas,

    brandPrimary: midnightEmerald.accent,
    brandHover: midnightEmerald.text,
    brandSubtle: midnightEmerald.surface,
    brandText: midnightEmerald.text,

    income: palette.emerald400,
    incomeSubtle: palette.emerald950,
    expense: palette.rose400,
    expenseFill: "#E8405F",
    expenseSubtle: palette.rose950,
    warning: palette.amber500,
    warningSubtle: palette.amber950,
    transfer: palette.blue500,
    transferSubtle: palette.blue950,

    overlay: `${midnightEmerald.canvas}CC`,
    success: palette.emerald400,
    danger: palette.rose400,
    dangerText: palette.rose300,
  },
};

export const lightTheme: SemanticTheme = {
  mode: "light",
  colors: {
    surfaceBase: palette.slate50,
    surfaceCard: palette.white,
    surfaceElevated: palette.white,
    surfaceSubtle: palette.slate100,

    borderSubtle: palette.slate200,
    borderDefault: palette.slate300,
    borderFocus: palette.cyan600,

    textPrimary: palette.slate900,
    textSecondary: palette.slate700,
    textMuted: palette.slate500,
    textInverse: palette.white,

    brandPrimary: palette.cyan600,
    brandHover: palette.cyan500,
    brandSubtle: palette.cyan50,
    brandText: palette.cyan600,

    income: palette.emerald600,
    incomeSubtle: palette.emerald500,
    expense: palette.rose600,
    expenseFill: palette.rose600,
    expenseSubtle: palette.rose500,
    warning: palette.amber600,
    warningSubtle: palette.amber500,
    transfer: palette.blue600,
    transferSubtle: palette.blue500,

    overlay: "rgba(15, 23, 42, 0.5)",
    success: palette.emerald600,
    danger: palette.rose600,
    dangerText: palette.rose600,
  },
};
