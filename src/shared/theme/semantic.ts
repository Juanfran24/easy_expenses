import { palette } from "./tokens";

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
    expenseSubtle: string;
    warning: string;
    warningSubtle: string;
    transfer: string;
    transferSubtle: string;

    // Overlays & Feedback
    overlay: string;
    success: string;
    danger: string;
  };
}

export const darkTheme: SemanticTheme = {
  mode: "dark",
  colors: {
    surfaceBase: palette.slate950,
    surfaceCard: palette.slate900,
    surfaceElevated: palette.slate850,
    surfaceSubtle: palette.slate800,

    borderSubtle: palette.slate800,
    borderDefault: palette.slate700,
    borderFocus: palette.cyan500,

    textPrimary: palette.white,
    textSecondary: palette.slate300,
    textMuted: palette.slate400,
    textInverse: palette.slate950,

    brandPrimary: palette.mint300,
    brandHover: palette.mint400,
    brandSubtle: palette.forest950,
    brandText: palette.mint300,

    income: palette.emerald500,
    incomeSubtle: palette.emerald950,
    expense: palette.rose500,
    expenseSubtle: palette.rose950,
    warning: palette.amber500,
    warningSubtle: palette.amber950,
    transfer: palette.blue500,
    transferSubtle: palette.blue950,

    overlay: "rgba(9, 13, 22, 0.8)",
    success: palette.emerald500,
    danger: palette.rose500,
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
    expenseSubtle: palette.rose500,
    warning: palette.amber600,
    warningSubtle: palette.amber500,
    transfer: palette.blue600,
    transferSubtle: palette.blue500,

    overlay: "rgba(15, 23, 42, 0.5)",
    success: palette.emerald600,
    danger: palette.rose600,
  },
};
